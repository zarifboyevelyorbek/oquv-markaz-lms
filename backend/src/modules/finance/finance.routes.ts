import { Router } from "express";
import { z } from "zod";
import { AccountType, Role, TransactionType } from "../../generated/prisma/client";
import { logAudit } from "../../lib/audit";
import { HttpError } from "../../lib/httpError";
import { prisma } from "../../lib/prisma";
import { requireAuth, requireRole } from "../../middleware/auth";

export const financeRouter = Router();

financeRouter.use(requireAuth);

financeRouter.get("/accounts", requireRole(Role.DIRECTOR, Role.ADMIN), async (req, res, next) => {
  try {
    const accounts = await prisma.account.findMany({
      where: { isActive: true },
      orderBy: { id: "asc" },
    });

    if (req.user!.role === Role.ADMIN) {
      return res.json(accounts.map((a) => ({ id: a.id, name: a.name, type: a.type })));
    }

    const enriched = await Promise.all(
      accounts.map(async (acc) => {
        const [paymentsSum, incomeTx, expenseTx, transferOut, transferIn] = await Promise.all([
          prisma.payment.aggregate({
            where: { accountId: acc.id, voidedAt: null, isHistorical: false },
            _sum: { amount: true },
          }),
          prisma.transaction.aggregate({
            where: { accountId: acc.id, type: TransactionType.INCOME },
            _sum: { amount: true },
          }),
          prisma.transaction.aggregate({
            where: { accountId: acc.id, type: TransactionType.EXPENSE },
            _sum: { amount: true },
          }),
          prisma.transaction.aggregate({
            where: { accountId: acc.id, type: TransactionType.TRANSFER },
            _sum: { amount: true },
          }),
          prisma.transaction.aggregate({
            where: { toAccountId: acc.id, type: TransactionType.TRANSFER },
            _sum: { amount: true },
          }),
        ]);

        const balance =
          acc.initialBalance +
          (paymentsSum._sum.amount || 0) +
          (incomeTx._sum.amount || 0) +
          (transferIn._sum.amount || 0) -
          (expenseTx._sum.amount || 0) -
          (transferOut._sum.amount || 0);

        return { ...acc, balance };
      })
    );

    res.json(enriched);
  } catch (err) {
    next(err);
  }
});

financeRouter.post("/accounts", requireRole(Role.DIRECTOR), async (req, res, next) => {
  try {
    const data = z
      .object({
        name: z.string().min(2),
        type: z.nativeEnum(AccountType),
        initialBalance: z.number().int().default(0),
      })
      .parse(req.body);
    const created = await prisma.account.create({ data });
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

financeRouter.get("/categories", requireRole(Role.DIRECTOR), async (_req, res, next) => {
  try {
    const cats = await prisma.expenseCategory.findMany({ orderBy: { name: "asc" } });
    res.json(cats);
  } catch (err) {
    next(err);
  }
});

financeRouter.post("/categories", requireRole(Role.DIRECTOR), async (req, res, next) => {
  try {
    const { name } = z.object({ name: z.string().min(2) }).parse(req.body);
    const created = await prisma.expenseCategory.create({ data: { name: name.trim() } });
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

financeRouter.get("/transactions", requireRole(Role.DIRECTOR), async (req, res, next) => {
  try {
    const from = req.query.from as string | undefined;
    const to = req.query.to as string | undefined;
    const type = req.query.type as TransactionType | undefined;

    const txs = await prisma.transaction.findMany({
      where: {
        ...(type ? { type } : {}),
        ...(from || to
          ? {
              date: {
                ...(from ? { gte: new Date(from) } : {}),
                ...(to ? { lte: new Date(`${to}T23:59:59.999Z`) } : {}),
              },
            }
          : {}),
      },
      include: {
        account: { select: { id: true, name: true } },
        toAccount: { select: { id: true, name: true } },
        category: { select: { id: true, name: true } },
        createdBy: { select: { id: true, fullName: true } },
      },
      orderBy: { date: "desc" },
    });
    res.json(txs);
  } catch (err) {
    next(err);
  }
});

financeRouter.post("/transactions", requireRole(Role.DIRECTOR), async (req, res, next) => {
  try {
    const data = z
      .object({
        accountId: z.number().int(),
        toAccountId: z.number().int().nullable().optional(),
        categoryId: z.number().int().nullable().optional(),
        type: z.nativeEnum(TransactionType),
        amount: z.number().int().positive(),
        date: z.string().optional(),
        note: z.string().nullable().optional(),
      })
      .parse(req.body);

    if (data.type === TransactionType.TRANSFER && !data.toAccountId) {
      throw new HttpError(400, "O'tkazma uchun qabul qiluvchi hisob tanlanishi kerak");
    }

    const created = await prisma.transaction.create({
      data: {
        accountId: data.accountId,
        toAccountId: data.toAccountId ?? null,
        categoryId: data.categoryId ?? null,
        type: data.type,
        amount: data.amount,
        date: data.date ? new Date(data.date) : new Date(),
        note: data.note ?? null,
        createdById: req.user!.id,
      },
      include: {
        account: { select: { id: true, name: true } },
        toAccount: { select: { id: true, name: true } },
        category: { select: { id: true, name: true } },
      },
    });

    await logAudit({
      userId: req.user!.id,
      action: "CREATE_TRANSACTION",
      entity: "Transaction",
      entityId: created.id,
      newValue: created,
    });

    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

financeRouter.get("/cash-closings", requireRole(Role.DIRECTOR), async (_req, res, next) => {
  try {
    const closings = await prisma.cashClosing.findMany({
      include: {
        account: { select: { id: true, name: true } },
        closedBy: { select: { id: true, fullName: true } },
      },
      orderBy: { date: "desc" },
      take: 30,
    });
    res.json(closings);
  } catch (err) {
    next(err);
  }
});

financeRouter.post("/cash-closings", requireRole(Role.DIRECTOR), async (req, res, next) => {
  try {
    const data = z
      .object({
        date: z.string(),
        accountId: z.number().int(),
        actualAmount: z.number().int().min(0),
        note: z.string().nullable().optional(),
      })
      .parse(req.body);

    const dayStart = new Date(`${data.date}T00:00:00.000Z`);
    const dayEnd = new Date(`${data.date}T23:59:59.999Z`);

    const payments = await prisma.payment.aggregate({
      where: {
        accountId: data.accountId,
        voidedAt: null,
        isHistorical: false,
        paidAt: { gte: dayStart, lte: dayEnd },
      },
      _sum: { amount: true },
    });

    const expenses = await prisma.transaction.aggregate({
      where: {
        accountId: data.accountId,
        type: TransactionType.EXPENSE,
        date: { gte: dayStart, lte: dayEnd },
      },
      _sum: { amount: true },
    });

    const expectedAmount = (payments._sum.amount || 0) - (expenses._sum.amount || 0);

    const closing = await prisma.cashClosing.create({
      data: {
        date: new Date(data.date),
        accountId: data.accountId,
        expectedAmount,
        actualAmount: data.actualAmount,
        note: data.note ?? null,
        closedById: req.user!.id,
      },
    });

    res.status(201).json(closing);
  } catch (err) {
    next(err);
  }
});

financeRouter.get("/summary", requireRole(Role.DIRECTOR), async (req, res, next) => {
  try {
    const period = (req.query.period as string) || new Date().toISOString().slice(0, 7);
    const [year, month] = period.split("-").map(Number);
    const start = new Date(Date.UTC(year, month - 1, 1));
    const end = new Date(Date.UTC(year, month, 0, 23, 59, 59, 999));

    const paymentsSum = await prisma.payment.aggregate({
      where: { voidedAt: null, isHistorical: false, paidAt: { gte: start, lte: end } },
      _sum: { amount: true },
    });
    const otherIncome = await prisma.transaction.aggregate({
      where: { type: TransactionType.INCOME, date: { gte: start, lte: end } },
      _sum: { amount: true },
    });
    const expensesSum = await prisma.transaction.aggregate({
      where: { type: TransactionType.EXPENSE, date: { gte: start, lte: end } },
      _sum: { amount: true },
    });

    const totalIncome = (paymentsSum._sum.amount || 0) + (otherIncome._sum.amount || 0);
    const totalExpense = expensesSum._sum.amount || 0;

    res.json({
      period,
      paymentsIncome: paymentsSum._sum.amount || 0,
      otherIncome: otherIncome._sum.amount || 0,
      totalIncome,
      totalExpense,
      profit: totalIncome - totalExpense,
    });
  } catch (err) {
    next(err);
  }
});
