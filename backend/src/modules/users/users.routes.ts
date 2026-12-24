import bcrypt from "bcryptjs";
import { Router } from "express";
import { z } from "zod";
import { Role, SalaryMethod } from "../../generated/prisma/client";
import { logAudit } from "../../lib/audit";
import { HttpError } from "../../lib/httpError";
import { normalizePhone } from "../../lib/phone";
import { prisma } from "../../lib/prisma";
import { clearAuthCache, requireAuth, requireRole } from "../../middleware/auth";

export const usersRouter = Router();

usersRouter.use(requireAuth);

usersRouter.get("/teachers", requireRole(Role.DIRECTOR, Role.ADMIN), async (_req, res, next) => {
  try {
    const teachers = await prisma.user.findMany({
      where: { role: Role.TEACHER, isActive: true },
      select: {
        id: true,
        fullName: true,
        phone: true,
        groups: {
          where: { status: "ACTIVE" },
          include: {
            course: { select: { id: true, name: true } },
            scheduleSlots: true,
          },
        },
      },
      orderBy: { fullName: "asc" },
    });
    res.json(teachers);
  } catch (err) {
    next(err);
  }
});

usersRouter.get("/", requireRole(Role.DIRECTOR), async (_req, res, next) => {
  try {
    const users = await prisma.user.findMany({
      select: {
        id: true,
        fullName: true,
        login: true,
        phone: true,
        role: true,
        isActive: true,
        salaryMethod: true,
        salaryRate: true,
        createdAt: true,
        groups: {
          where: { status: "ACTIVE" },
          select: {
            id: true,
            name: true,
            scheduleSlots: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });
    res.json(users);
  } catch (err) {
    next(err);
  }
});

const createUserSchema = z.object({
  fullName: z.string().min(2),
  login: z.string().min(3),
  phone: z.string().optional(),
  password: z.string().min(6),
  role: z.nativeEnum(Role),
  salaryMethod: z.nativeEnum(SalaryMethod).optional(),
  salaryRate: z.number().int().min(0).optional(),
});

usersRouter.post("/", requireRole(Role.DIRECTOR), async (req, res, next) => {
  try {
    const data = createUserSchema.parse(req.body);
    const exists = await prisma.user.findUnique({ where: { login: data.login } });
    if (exists) throw new HttpError(409, "Bu login band");

    const passwordHash = await bcrypt.hash(data.password, 10);
    const created = await prisma.user.create({
      data: {
        fullName: data.fullName,
        login: data.login,
        phone: data.phone ? normalizePhone(data.phone) : null,
        passwordHash,
        role: data.role,
        salaryMethod: data.salaryMethod ?? SalaryMethod.FIXED,
        salaryRate: data.salaryRate ?? 0,
      },
      select: {
        id: true,
        fullName: true,
        login: true,
        phone: true,
        role: true,
        isActive: true,
        salaryMethod: true,
        salaryRate: true,
      },
    });

    await logAudit({
      userId: req.user!.id,
      action: "CREATE",
      entity: "User",
      entityId: created.id,
      newValue: created,
    });

    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

const updateUserSchema = z.object({
  fullName: z.string().min(2).optional(),
  phone: z.string().nullable().optional(),
  role: z.nativeEnum(Role).optional(),
  isActive: z.boolean().optional(),
  password: z.string().min(6).optional(),
  salaryMethod: z.nativeEnum(SalaryMethod).optional(),
  salaryRate: z.number().int().min(0).optional(),
});

usersRouter.patch("/:id", requireRole(Role.DIRECTOR), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const data = updateUserSchema.parse(req.body);
    const existing = await prisma.user.findUnique({ where: { id } });
    if (!existing) throw new HttpError(404, "Xodim topilmadi");

    const updateData: Record<string, unknown> = {};
    if (data.fullName !== undefined) updateData.fullName = data.fullName;
    if (data.phone !== undefined) updateData.phone = data.phone ? normalizePhone(data.phone) : null;
    if (data.role !== undefined) updateData.role = data.role;
    if (data.isActive !== undefined) updateData.isActive = data.isActive;
    if (data.salaryMethod !== undefined) updateData.salaryMethod = data.salaryMethod;
    if (data.salaryRate !== undefined) updateData.salaryRate = data.salaryRate;
    if (data.password) updateData.passwordHash = await bcrypt.hash(data.password, 10);

    const updated = await prisma.user.update({
      where: { id },
      data: updateData,
      select: {
        id: true,
        fullName: true,
        login: true,
        phone: true,
        role: true,
        isActive: true,
        salaryMethod: true,
        salaryRate: true,
      },
    });

    await logAudit({
      userId: req.user!.id,
      action: "UPDATE",
      entity: "User",
      entityId: id,
      oldValue: { fullName: existing.fullName, role: existing.role, isActive: existing.isActive },
      newValue: updated,
    });

    clearAuthCache(id);
    res.json(updated);
  } catch (err) {
    next(err);
  }
});
