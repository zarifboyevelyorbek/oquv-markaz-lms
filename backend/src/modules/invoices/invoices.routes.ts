import { Router } from "express";
import { z } from "zod";
import { DiscountType, Role, StudentStatus } from "../../generated/prisma/client";
import { logAudit } from "../../lib/audit";
import { prisma } from "../../lib/prisma";
import { requireAuth, requireRole } from "../../middleware/auth";

export const invoicesRouter = Router();

invoicesRouter.use(requireAuth, requireRole(Role.DIRECTOR, Role.ADMIN));

function countWeekdaysInRange(start: Date, end: Date, weekdays: number[]): number {
  if (weekdays.length === 0) return 0;
  let count = 0;
  const set = new Set(weekdays);
  for (let d = new Date(start); d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
    const day = d.getUTCDay() === 0 ? 7 : d.getUTCDay();
    if (set.has(day)) count++;
  }
  return count;
}

export async function generateInvoicesForPeriod(period: string) {
  const [yearStr, monthStr] = period.split("-");
  const year = Number(yearStr);
  const month = Number(monthStr); // 1..12

  const monthStart = new Date(Date.UTC(year, month - 1, 1));
  const monthEnd = new Date(Date.UTC(year, month, 0));

  const dueDaySetting = await prisma.setting.findUnique({ where: { key: "payment_due_day" } });
  const dueDay = Math.min(28, Math.max(1, Number(dueDaySetting?.value || 10)));
  const dueDate = new Date(Date.UTC(year, month - 1, dueDay));

  const enrollments = await prisma.enrollment.findMany({
    where: {
      joinedAt: { lte: monthEnd },
      OR: [{ leftAt: null }, { leftAt: { gte: monthStart } }],
    },
    include: {
      student: true,
      group: {
        include: {
          course: true,
          scheduleSlots: true,
        },
      },
    },
  });

  let createdCount = 0;
  let skippedCount = 0;

  for (const enr of enrollments) {
    // Skip if student is frozen or enrollment frozen for the whole period
    if (enr.student.status === StudentStatus.FROZEN) {
      skippedCount++;
      continue;
    }
    if (
      enr.frozenFrom &&
      enr.frozenFrom <= monthStart &&
      (!enr.frozenTo || enr.frozenTo >= monthEnd)
    ) {
      skippedCount++;
      continue;
    }

    const existing = await prisma.invoice.findUnique({
      where: { enrollmentId_period: { enrollmentId: enr.id, period } },
    });
    if (existing) {
      skippedCount++;
      continue;
    }

    const basePrice = enr.group.course.monthlyPrice;
    const weekdays = enr.group.scheduleSlots.map((s) => s.dayOfWeek);
    const totalLessonsInMonth = countWeekdaysInRange(monthStart, monthEnd, weekdays);

    const effectiveStart = enr.joinedAt > monthStart ? enr.joinedAt : monthStart;
    const effectiveEnd = enr.leftAt && enr.leftAt < monthEnd ? enr.leftAt : monthEnd;

    let amount = basePrice;
    if (totalLessonsInMonth > 0 && (effectiveStart > monthStart || effectiveEnd < monthEnd)) {
      const remainingLessons = countWeekdaysInRange(effectiveStart, effectiveEnd, weekdays);
      amount = Math.round((basePrice * remainingLessons) / totalLessonsInMonth);
    }

    if (enr.discountType === DiscountType.PERCENT && enr.discountValue > 0) {
      amount = Math.round((amount * Math.max(0, 100 - enr.discountValue)) / 100);
    } else if (enr.discountType === DiscountType.AMOUNT && enr.discountValue > 0) {
      amount = Math.max(0, amount - enr.discountValue);
    }

    await prisma.invoice.create({
      data: {
        enrollmentId: enr.id,
        period,
        amount,
        dueDate,
      },
    });
    createdCount++;
  }

  return { createdCount, skippedCount };
}

invoicesRouter.get("/", async (req, res, next) => {
  try {
    const period = req.query.period as string | undefined;
    const groupId = req.query.groupId ? Number(req.query.groupId) : undefined;
    const statusFilter = req.query.status as "PAID" | "PARTIAL" | "UNPAID" | undefined;

    const invoices = await prisma.invoice.findMany({
      where: {
        ...(period ? { period } : {}),
        ...(groupId ? { enrollment: { groupId } } : {}),
      },
      include: {
        enrollment: {
          include: {
            student: { select: { id: true, fullName: true, phone: true } },
            group: { select: { id: true, name: true } },
          },
        },
        allocations: {
          include: {
            payment: { select: { id: true, voidedAt: true } },
          },
        },
      },
      orderBy: [{ period: "desc" }, { id: "desc" }],
    });

    const mapped = invoices.map((inv) => {
      const paidAmount = inv.allocations
        .filter((a) => !a.payment.voidedAt)
        .reduce((s, a) => s + a.amount, 0);
      const status =
        paidAmount >= inv.amount ? "PAID" : paidAmount > 0 ? "PARTIAL" : "UNPAID";
      return {
        ...inv,
        paidAmount,
        remainingAmount: Math.max(0, inv.amount - paidAmount),
        status,
      };
    });

    const filtered = statusFilter ? mapped.filter((i) => i.status === statusFilter) : mapped;
    res.json(filtered);
  } catch (err) {
    next(err);
  }
});

invoicesRouter.post("/generate", async (req, res, next) => {
  try {
    const { period } = z
      .object({ period: z.string().regex(/^\d{4}-\d{2}$/) })
      .parse(req.body);
    const result = await generateInvoicesForPeriod(period);

    await logAudit({
      userId: req.user!.id,
      action: "GENERATE_INVOICES",
      entity: "Invoice",
      newValue: { period, ...result },
    });

    res.json(result);
  } catch (err) {
    next(err);
  }
});

invoicesRouter.get("/debtors", async (req, res, next) => {
  try {
    const groupId = req.query.groupId ? Number(req.query.groupId) : undefined;
    const students = await prisma.student.findMany({
      where: {
        isArchived: false,
        ...(groupId
          ? { enrollments: { some: { groupId, leftAt: null } } }
          : {}),
      },
      include: {
        guardians: true,
        enrollments: {
          include: {
            group: { select: { id: true, name: true } },
            invoices: true,
          },
        },
        payments: {
          where: { voidedAt: null, isHistorical: false },
        },
      },
    });

    const debtors = students
      .map((s) => {
        const initial = s.enrollments.reduce((acc, e) => acc + e.initialBalance, 0);
        const invoiced = s.enrollments.reduce(
          (acc, e) => acc + e.invoices.reduce((x, i) => x + i.amount, 0),
          0
        );
        const paid = s.payments.reduce((acc, p) => acc + p.amount, 0);
        const debt = initial + invoiced - paid;
        return {
          studentId: s.id,
          fullName: s.fullName,
          phone: s.phone,
          guardian: s.guardians[0] || null,
          groups: s.enrollments.filter((e) => !e.leftAt).map((e) => e.group.name),
          debt,
        };
      })
      .filter((d) => d.debt > 0)
      .sort((a, b) => b.debt - a.debt);

    res.json(debtors);
  } catch (err) {
    next(err);
  }
});
