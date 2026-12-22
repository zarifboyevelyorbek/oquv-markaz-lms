import { Router } from "express";
import { z } from "zod";
import { PaymentMethod, Role } from "../../generated/prisma/client";
import { logAudit } from "../../lib/audit";
import { HttpError } from "../../lib/httpError";
import { prisma } from "../../lib/prisma";
import { requireAuth, requireRole } from "../../middleware/auth";

export const paymentsRouter = Router();

paymentsRouter.use(requireAuth, requireRole(Role.DIRECTOR, Role.ADMIN));

paymentsRouter.get("/", async (req, res, next) => {
  try {
    const studentId = req.query.studentId ? Number(req.query.studentId) : undefined;
    const method = req.query.method as PaymentMethod | undefined;
    const period = req.query.period as string | undefined;
    const includeVoided = req.query.includeVoided === "true";

    const payments = await prisma.payment.findMany({
      where: {
        ...(studentId ? { studentId } : {}),
        ...(method ? { method } : {}),
        ...(period ? { period } : {}),
        ...(!includeVoided ? { voidedAt: null } : {}),
      },
      include: {
        student: { select: { id: true, fullName: true, phone: true } },
        enrollment: { include: { group: { select: { id: true, name: true } } } },
        account: { select: { id: true, name: true } },
        receivedBy: { select: { id: true, fullName: true } },
        voidedBy: { select: { id: true, fullName: true } },
      },
      orderBy: { paidAt: "desc" },
    });

    res.json(payments);
  } catch (err) {
    next(err);
  }
});

const createPaymentSchema = z.object({
  studentId: z.number().int(),
  enrollmentId: z.number().int().nullable().optional(),
  amount: z.number().int().positive(),
  method: z.nativeEnum(PaymentMethod),
  accountId: z.number().int(),
  period: z.string().optional(),
  paidAt: z.string().optional(),
  note: z.string().nullable().optional(),
});

paymentsRouter.post("/", async (req, res, next) => {
  try {
    const data = createPaymentSchema.parse(req.body);

    const payment = await prisma.$transaction(async (tx) => {
      const created = await tx.payment.create({
        data: {
          studentId: data.studentId,
          enrollmentId: data.enrollmentId ?? null,
          amount: data.amount,
          method: data.method,
          accountId: data.accountId,
          period: data.period ?? new Date().toISOString().slice(0, 7),
          paidAt: data.paidAt ? new Date(data.paidAt) : new Date(),
          receivedById: req.user!.id,
          note: data.note ?? null,
        },
      });

      // Allocate to oldest unpaid invoices first (FIFO)
      const invoices = await tx.invoice.findMany({
        where: {
          enrollment: {
            studentId: data.studentId,
            ...(data.enrollmentId ? { id: data.enrollmentId } : {}),
          },
        },
        include: {
          allocations: {
            include: { payment: { select: { voidedAt: true } } },
          },
        },
        orderBy: [{ period: "asc" }, { id: "asc" }],
      });

      let remainingToAllocate = data.amount;
      for (const inv of invoices) {
        if (remainingToAllocate <= 0) break;
        const alreadyPaid = inv.allocations
          .filter((a) => !a.payment.voidedAt)
          .reduce((s, a) => s + a.amount, 0);
        const unpaid = inv.amount - alreadyPaid;
        if (unpaid <= 0) continue;

        const allocate = Math.min(remainingToAllocate, unpaid);
        await tx.paymentAllocation.create({
          data: {
            paymentId: created.id,
            invoiceId: inv.id,
            amount: allocate,
          },
        });
        remainingToAllocate -= allocate;
      }

      return tx.payment.findUnique({
        where: { id: created.id },
        include: {
          student: { select: { id: true, fullName: true } },
          account: { select: { id: true, name: true } },
          receivedBy: { select: { id: true, fullName: true } },
          allocations: true,
        },
      });
    });

    await logAudit({
      userId: req.user!.id,
      action: "CREATE_PAYMENT",
      entity: "Payment",
      entityId: payment!.id,
      newValue: { studentId: data.studentId, amount: data.amount, method: data.method },
    });

    res.status(201).json(payment);
  } catch (err) {
    next(err);
  }
});

paymentsRouter.post("/:id/void", requireRole(Role.DIRECTOR), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const { reason } = z.object({ reason: z.string().min(2) }).parse(req.body);

    const existing = await prisma.payment.findUnique({ where: { id } });
    if (!existing) throw new HttpError(404, "To'lov topilmadi");
    if (existing.voidedAt) throw new HttpError(400, "Bu to'lov allaqachon bekor qilingan");

    const updated = await prisma.$transaction(async (tx) => {
      await tx.paymentAllocation.deleteMany({ where: { paymentId: id } });
      return tx.payment.update({
        where: { id },
        data: {
          voidedAt: new Date(),
          voidedById: req.user!.id,
          voidReason: reason.trim(),
        },
      });
    });

    await logAudit({
      userId: req.user!.id,
      action: "VOID_PAYMENT",
      entity: "Payment",
      entityId: id,
      oldValue: { amount: existing.amount },
      newValue: { voidReason: reason.trim() },
    });

    res.json(updated);
  } catch (err) {
    next(err);
  }
});
