import { Router } from "express";
import { z } from "zod";
import { Role } from "../../generated/prisma/client";
import { logAudit } from "../../lib/audit";
import { HttpError } from "../../lib/httpError";
import { prisma } from "../../lib/prisma";
import { requireAuth, requireRole } from "../../middleware/auth";

export const coursesRouter = Router();

coursesRouter.use(requireAuth);

coursesRouter.get("/", async (_req, res, next) => {
  try {
    const courses = await prisma.course.findMany({
      include: {
        _count: { select: { groups: true } },
      },
      orderBy: { name: "asc" },
    });
    res.json(courses);
  } catch (err) {
    next(err);
  }
});

const courseSchema = z.object({
  name: z.string().min(2),
  monthlyPrice: z.number().int().min(0),
  durationMonths: z.number().int().min(1).default(6),
  isActive: z.boolean().optional(),
});

coursesRouter.post("/", requireRole(Role.DIRECTOR, Role.ADMIN), async (req, res, next) => {
  try {
    const data = courseSchema.parse(req.body);
    const exists = await prisma.course.findUnique({ where: { name: data.name.trim() } });
    if (exists) throw new HttpError(409, "Bu nomli kurs mavjud");

    const created = await prisma.course.create({
      data: {
        name: data.name.trim(),
        monthlyPrice: data.monthlyPrice,
        durationMonths: data.durationMonths,
        isActive: data.isActive ?? true,
      },
    });

    await logAudit({
      userId: req.user!.id,
      action: "CREATE",
      entity: "Course",
      entityId: created.id,
      newValue: created,
    });

    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

coursesRouter.patch("/:id", requireRole(Role.DIRECTOR, Role.ADMIN), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const data = courseSchema.partial().parse(req.body);
    const existing = await prisma.course.findUnique({ where: { id } });
    if (!existing) throw new HttpError(404, "Kurs topilmadi");

    const updated = await prisma.course.update({
      where: { id },
      data,
    });

    await logAudit({
      userId: req.user!.id,
      action: "UPDATE",
      entity: "Course",
      entityId: id,
      oldValue: existing,
      newValue: updated,
    });

    res.json(updated);
  } catch (err) {
    next(err);
  }
});
