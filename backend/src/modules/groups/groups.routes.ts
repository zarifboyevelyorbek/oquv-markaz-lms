import { Router } from "express";
import { z } from "zod";
import { DiscountType, GroupStatus, Role } from "../../generated/prisma/client";
import { logAudit } from "../../lib/audit";
import { HttpError } from "../../lib/httpError";
import { prisma } from "../../lib/prisma";
import { requireAuth, requireRole } from "../../middleware/auth";

export const groupsRouter = Router();

groupsRouter.use(requireAuth);

function timeToMinutes(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

export async function checkTeacherScheduleConflict(
  teacherId: number,
  slots: { dayOfWeek: number; startTime: string; endTime: string }[],
  excludeGroupId?: number
) {
  const otherGroups = await prisma.group.findMany({
    where: {
      teacherId,
      status: GroupStatus.ACTIVE,
      ...(excludeGroupId ? { id: { not: excludeGroupId } } : {}),
    },
    include: { scheduleSlots: true },
  });

  for (const slot of slots) {
    const sStart = timeToMinutes(slot.startTime);
    const sEnd = timeToMinutes(slot.endTime);
    if (sEnd <= sStart) {
      throw new HttpError(400, "Tugash vaqti boshlanish vaqtidan katta bo'lishi kerak");
    }

    for (const g of otherGroups) {
      for (const existing of g.scheduleSlots) {
        if (existing.dayOfWeek !== slot.dayOfWeek) continue;
        const eStart = timeToMinutes(existing.startTime);
        const eEnd = timeToMinutes(existing.endTime);
        if (sStart < eEnd && sEnd > eStart) {
          throw new HttpError(
            409,
            `O'qituvchining "${g.name}" guruhi bilan vaqt to'qnashuvi (${existing.startTime}-${existing.endTime})`
          );
        }
      }
    }
  }
}

groupsRouter.get("/", async (req, res, next) => {
  try {
    const isTeacher = req.user!.role === Role.TEACHER;
    const status = req.query.status as GroupStatus | undefined;

    const groups = await prisma.group.findMany({
      where: {
        ...(isTeacher ? { teacherId: req.user!.id } : {}),
        ...(status ? { status } : {}),
      },
      include: {
        course: true,
        teacher: { select: { id: true, fullName: true } },
        scheduleSlots: { orderBy: { dayOfWeek: "asc" } },
        _count: {
          select: {
            enrollments: { where: { leftAt: null } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    res.json(groups);
  } catch (err) {
    next(err);
  }
});

groupsRouter.get("/:id", async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const isTeacher = req.user!.role === Role.TEACHER;

    const group = await prisma.group.findUnique({
      where: { id },
      include: {
        course: true,
        teacher: { select: { id: true, fullName: true } },
        scheduleSlots: { orderBy: { dayOfWeek: "asc" } },
        enrollments: {
          include: {
            student: {
              include: { guardians: true },
            },
          },
          orderBy: { joinedAt: "asc" },
        },
      },
    });

    if (!group) throw new HttpError(404, "Guruh topilmadi");
    if (isTeacher && group.teacherId !== req.user!.id) {
      throw new HttpError(403, "Boshqa o'qituvchining guruhini ko'rish mumkin emas");
    }

    if (isTeacher) {
      return res.json({
        ...group,
        enrollments: group.enrollments.map((e) => ({
          ...e,
          student: {
            ...e.student,
            phone: "***",
            guardians: e.student.guardians.map((g) => ({ ...g, phone: "***" })),
          },
        })),
      });
    }

    res.json(group);
  } catch (err) {
    next(err);
  }
});

const slotSchema = z.object({
  dayOfWeek: z.number().int().min(1).max(7),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  endTime: z.string().regex(/^\d{2}:\d{2}$/),
});

const groupSchema = z.object({
  name: z.string().min(2),
  courseId: z.number().int(),
  teacherId: z.number().int(),
  startDate: z.string(),
  maxStudents: z.number().int().min(1).default(15),
  status: z.nativeEnum(GroupStatus).optional(),
  scheduleSlots: z.array(slotSchema).min(1),
});

groupsRouter.post("/", requireRole(Role.DIRECTOR, Role.ADMIN), async (req, res, next) => {
  try {
    const data = groupSchema.parse(req.body);
    await checkTeacherScheduleConflict(data.teacherId, data.scheduleSlots);

    const created = await prisma.group.create({
      data: {
        name: data.name.trim(),
        courseId: data.courseId,
        teacherId: data.teacherId,
        startDate: new Date(data.startDate),
        maxStudents: data.maxStudents,
        status: data.status ?? GroupStatus.ACTIVE,
        scheduleSlots: {
          create: data.scheduleSlots,
        },
      },
      include: {
        course: true,
        teacher: { select: { id: true, fullName: true } },
        scheduleSlots: true,
      },
    });

    await logAudit({
      userId: req.user!.id,
      action: "CREATE",
      entity: "Group",
      entityId: created.id,
      newValue: created,
    });

    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

groupsRouter.patch("/:id", requireRole(Role.DIRECTOR, Role.ADMIN), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const data = groupSchema.partial().parse(req.body);
    const existing = await prisma.group.findUnique({
      where: { id },
      include: { scheduleSlots: true },
    });
    if (!existing) throw new HttpError(404, "Guruh topilmadi");

    const nextTeacherId = data.teacherId ?? existing.teacherId;
    const nextSlots = data.scheduleSlots ?? existing.scheduleSlots;
    const nextStatus = data.status ?? existing.status;

    if (nextStatus === GroupStatus.ACTIVE) {
      await checkTeacherScheduleConflict(nextTeacherId, nextSlots, id);
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (data.scheduleSlots) {
        await tx.scheduleSlot.deleteMany({ where: { groupId: id } });
      }
      return tx.group.update({
        where: { id },
        data: {
          ...(data.name !== undefined ? { name: data.name.trim() } : {}),
          ...(data.courseId !== undefined ? { courseId: data.courseId } : {}),
          ...(data.teacherId !== undefined ? { teacherId: data.teacherId } : {}),
          ...(data.startDate !== undefined ? { startDate: new Date(data.startDate) } : {}),
          ...(data.maxStudents !== undefined ? { maxStudents: data.maxStudents } : {}),
          ...(data.status !== undefined ? { status: data.status } : {}),
          ...(data.scheduleSlots
            ? { scheduleSlots: { create: data.scheduleSlots } }
            : {}),
        },
        include: {
          course: true,
          teacher: { select: { id: true, fullName: true } },
          scheduleSlots: true,
        },
      });
    });

    await logAudit({
      userId: req.user!.id,
      action: "UPDATE",
      entity: "Group",
      entityId: id,
      oldValue: existing,
      newValue: updated,
    });

    res.json(updated);
  } catch (err) {
    next(err);
  }
});

const enrollSchema = z.object({
  studentId: z.number().int(),
  joinedAt: z.string().optional(),
  discountType: z.nativeEnum(DiscountType).optional(),
  discountValue: z.number().int().min(0).optional(),
  discountReason: z.string().nullable().optional(),
});

groupsRouter.post("/:id/students", requireRole(Role.DIRECTOR, Role.ADMIN), async (req, res, next) => {
  try {
    const groupId = Number(req.params.id);
    const data = enrollSchema.parse(req.body);

    const activeEnrollment = await prisma.enrollment.findFirst({
      where: {
        groupId,
        studentId: data.studentId,
        leftAt: null,
      },
    });
    if (activeEnrollment) {
      throw new HttpError(409, "O'quvchi allaqachon bu guruhda");
    }

    const enrollment = await prisma.enrollment.create({
      data: {
        groupId,
        studentId: data.studentId,
        joinedAt: data.joinedAt ? new Date(data.joinedAt) : new Date(),
        discountType: data.discountType ?? DiscountType.NONE,
        discountValue: data.discountValue ?? 0,
        discountReason: data.discountReason ?? null,
      },
      include: {
        student: true,
        group: true,
      },
    });

    await logAudit({
      userId: req.user!.id,
      action: "ENROLL",
      entity: "Enrollment",
      entityId: enrollment.id,
      newValue: enrollment,
    });

    res.status(201).json(enrollment);
  } catch (err) {
    next(err);
  }
});

groupsRouter.post(
  "/:id/students/:enrollmentId/leave",
  requireRole(Role.DIRECTOR, Role.ADMIN),
  async (req, res, next) => {
    try {
      const enrollmentId = Number(req.params.enrollmentId);
      const enrollment = await prisma.enrollment.update({
        where: { id: enrollmentId },
        data: { leftAt: new Date() },
      });

      await logAudit({
        userId: req.user!.id,
        action: "LEAVE_GROUP",
        entity: "Enrollment",
        entityId: enrollmentId,
      });

      res.json(enrollment);
    } catch (err) {
      next(err);
    }
  }
);

groupsRouter.post(
  "/:id/students/:enrollmentId/transfer",
  requireRole(Role.DIRECTOR, Role.ADMIN),
  async (req, res, next) => {
    try {
      const enrollmentId = Number(req.params.enrollmentId);
      const { targetGroupId } = z.object({ targetGroupId: z.number().int() }).parse(req.body);

      const oldEnrollment = await prisma.enrollment.findUnique({ where: { id: enrollmentId } });
      if (!oldEnrollment) throw new HttpError(404, "Yozuv topilmadi");

      const newEnrollment = await prisma.$transaction(async (tx) => {
        await tx.enrollment.update({
          where: { id: enrollmentId },
          data: { leftAt: new Date() },
        });
        return tx.enrollment.create({
          data: {
            studentId: oldEnrollment.studentId,
            groupId: targetGroupId,
            joinedAt: new Date(),
            discountType: oldEnrollment.discountType,
            discountValue: oldEnrollment.discountValue,
            discountReason: oldEnrollment.discountReason,
          },
          include: { student: true, group: true },
        });
      });

      await logAudit({
        userId: req.user!.id,
        action: "TRANSFER_GROUP",
        entity: "Enrollment",
        entityId: enrollmentId,
        newValue: { targetGroupId, newEnrollmentId: newEnrollment.id },
      });

      res.status(201).json(newEnrollment);
    } catch (err) {
      next(err);
    }
  }
);
