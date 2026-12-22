import { Router } from "express";
import { z } from "zod";
import {
  LessonStatus,
  Role,
  SalaryMethod,
  SalaryStatus,
  TransactionType,
} from "../../generated/prisma/client";
import { logAudit } from "../../lib/audit";
import { HttpError } from "../../lib/httpError";
import { prisma } from "../../lib/prisma";
import { requireAuth, requireRole } from "../../middleware/auth";

export const salariesRouter = Router();

salariesRouter.use(requireAuth, requireRole(Role.DIRECTOR, Role.TEACHER));

salariesRouter.get("/", async (req, res, next) => {
  try {
    const period = req.query.period as string | undefined;
    const isTeacher = req.user!.role === Role.TEACHER;

    const salaries = await prisma.salary.findMany({
      where: {
        ...(period ? { period } : {}),
        ...(isTeacher ? { teacherId: req.user!.id } : {}),
      },
      include: {
        teacher: {
          select: { id: true, fullName: true, salaryMethod: true, salaryRate: true },
        },
      },
      orderBy: [{ period: "desc" }, { id: "desc" }],
    });

    res.json(salaries);
  } catch (err) {
    next(err);
  }
});

salariesRouter.post("/calculate", requireRole(Role.DIRECTOR), async (req, res, next) => {
  try {
    const { period } = z
      .object({ period: z.string().regex(/^\d{4}-\d{2}$/) })
      .parse(req.body);
    const [year, month] = period.split("-").map(Number);
    const start = new Date(Date.UTC(year, month - 1, 1));
    const end = new Date(Date.UTC(year, month, 0, 23, 59, 59, 999));

    const teachers = await prisma.user.findMany({
      where: { role: Role.TEACHER, isActive: true },
    });

    const results = [];
    for (const t of teachers) {
      let calculated = 0;

      if (t.salaryMethod === SalaryMethod.FIXED) {
        calculated = t.salaryRate;
      } else if (t.salaryMethod === SalaryMethod.PER_LESSON) {
        const lessonsCount = await prisma.lesson.count({
          where: {
            group: { teacherId: t.id },
            status: LessonStatus.COMPLETED,
            date: { gte: start, lte: end },
          },
        });
        calculated = lessonsCount * t.salaryRate;
      } else if (t.salaryMethod === SalaryMethod.PERCENT) {
        const invoices = await prisma.invoice.aggregate({
          where: {
            period,
            enrollment: { group: { teacherId: t.id } },
          },
          _sum: { amount: true },
        });
        calculated = Math.round(((invoices._sum.amount || 0) * t.salaryRate) / 100);
      }

      const existing = await prisma.salary.findUnique({
        where: { teacherId_period: { teacherId: t.id, period } },
      });

      const salary = existing
        ? await prisma.salary.update({
            where: { id: existing.id },
            data: { amount: calculated },
          })
        : await prisma.salary.create({
            data: {
              teacherId: t.id,
              period,
              amount: calculated,
            },
          });

      results.push(salary);
    }

    res.json(results);
  } catch (err) {
    next(err);
  }
});

salariesRouter.post("/:id/pay", requireRole(Role.DIRECTOR), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const data = z
      .object({
        amount: z.number().int().positive(),
        isAdvance: z.boolean().optional(),
        accountId: z.number().int().optional(),
        note: z.string().optional(),
      })
      .parse(req.body);

    const existing = await prisma.salary.findUnique({
      where: { id },
      include: { teacher: true },
    });
    if (!existing) throw new HttpError(404, "Oylik yozuvi topilmadi");

    const nextAdvance = data.isAdvance
      ? existing.advanceAmount + data.amount
      : existing.advanceAmount;
    const nextPaid = existing.paidAmount + data.amount;
    const nextStatus =
      nextPaid >= existing.amount
        ? SalaryStatus.PAID
        : nextPaid > 0
          ? SalaryStatus.PARTIAL
          : SalaryStatus.PENDING;

    const updated = await prisma.$transaction(async (tx) => {
      const sal = await tx.salary.update({
        where: { id },
        data: {
          advanceAmount: nextAdvance,
          paidAmount: nextPaid,
          status: nextStatus,
          paidAt: new Date(),
          note: data.note ?? existing.note,
        },
      });

      if (data.accountId) {
        let salaryCat = await tx.expenseCategory.findFirst({ where: { name: "Oylik" } });
        if (!salaryCat) {
          salaryCat = await tx.expenseCategory.create({ data: { name: "Oylik" } });
        }
        await tx.transaction.create({
          data: {
            accountId: data.accountId,
            categoryId: salaryCat.id,
            type: TransactionType.EXPENSE,
            amount: data.amount,
            note: `${existing.teacher.fullName} — ${existing.period} (${data.isAdvance ? "Avans" : "Oylik"})`,
            createdById: req.user!.id,
          },
        });
      }
      return sal;
    });

    await logAudit({
      userId: req.user!.id,
      action: "PAY_SALARY",
      entity: "Salary",
      entityId: id,
      newValue: data,
    });

    res.json(updated);
  } catch (err) {
    next(err);
  }
});
