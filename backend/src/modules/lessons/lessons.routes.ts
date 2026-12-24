import { Router } from "express";
import { z } from "zod";
import {
  AttendanceStatus,
  GroupStatus,
  LessonStatus,
  NotificationType,
  Role,
} from "../../generated/prisma/client";
import { logAudit } from "../../lib/audit";
import { HttpError } from "../../lib/httpError";
import { prisma } from "../../lib/prisma";
import { requireAuth, requireRole } from "../../middleware/auth";
import {
  formatTemplate,
  getAttendanceTemplate,
  processNotificationQueue,
  queueNotification,
} from "../notifications/notification.service";

export const lessonsRouter = Router();

lessonsRouter.use(requireAuth);

function toDateOnly(d: Date): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

function getTashkentNow(): { dateStr: string; timeStr: string } {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Tashkent",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date());
  const get = (type: string) => parts.find((p) => p.type === type)?.value || "00";
  return {
    dateStr: `${get("year")}-${get("month")}-${get("day")}`,
    timeStr: `${get("hour")}:${get("minute")}`,
  };
}

function isWithinLessonTime(lesson: { date: Date; startTime: string; endTime: string }): boolean {
  const now = getTashkentNow();
  const lessonDate = lesson.date.toISOString().slice(0, 10);
  return lessonDate === now.dateStr && now.timeStr >= lesson.startTime && now.timeStr <= lesson.endTime;
}

function getIsoWeekday(d: Date): number {
  const day = d.getUTCDay();
  return day === 0 ? 7 : day;
}

export async function generateLessonsForRange(from: Date, to: Date) {
  const start = toDateOnly(from);
  const end = toDateOnly(to);

  const [holidays, groups, existingLessons] = await Promise.all([
    prisma.holiday.findMany({ where: { date: { gte: start, lte: end } } }),
    prisma.group.findMany({
      where: { status: GroupStatus.ACTIVE },
      include: { scheduleSlots: true },
    }),
    prisma.lesson.findMany({
      where: { date: { gte: start, lte: end } },
      select: { groupId: true, date: true, startTime: true },
    }),
  ]);

  const holidaySet = new Set(holidays.map((h) => h.date.toISOString().slice(0, 10)));
  const existingSet = new Set(
    existingLessons.map((l) => `${l.groupId}|${l.date.toISOString().slice(0, 10)}|${l.startTime}`)
  );

  const toCreate: {
    groupId: number;
    date: Date;
    startTime: string;
    endTime: string;
    status: LessonStatus;
  }[] = [];

  for (let cur = new Date(start); cur <= end; cur.setUTCDate(cur.getUTCDate() + 1)) {
    const iso = cur.toISOString().slice(0, 10);
    if (holidaySet.has(iso)) continue;
    const weekday = getIsoWeekday(cur);

    for (const g of groups) {
      if (toDateOnly(g.startDate) > cur) continue;
      for (const slot of g.scheduleSlots) {
        if (slot.dayOfWeek !== weekday) continue;
        const key = `${g.id}|${iso}|${slot.startTime}`;
        if (!existingSet.has(key)) {
          existingSet.add(key);
          toCreate.push({
            groupId: g.id,
            date: new Date(cur),
            startTime: slot.startTime,
            endTime: slot.endTime,
            status: LessonStatus.SCHEDULED,
          });
        }
      }
    }
  }

  if (toCreate.length > 0) {
    await prisma.lesson.createMany({ data: toCreate });
  }
  return toCreate.length;
}

lessonsRouter.get("/holidays", async (_req, res, next) => {
  try {
    const holidays = await prisma.holiday.findMany({ orderBy: { date: "asc" } });
    res.json(holidays);
  } catch (err) {
    next(err);
  }
});

lessonsRouter.post("/holidays", requireRole(Role.DIRECTOR, Role.ADMIN), async (req, res, next) => {
  try {
    const { date, name } = z.object({ date: z.string(), name: z.string().min(1) }).parse(req.body);
    const created = await prisma.holiday.create({
      data: { date: new Date(date), name: name.trim() },
    });
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

lessonsRouter.delete("/holidays/:id", requireRole(Role.DIRECTOR, Role.ADMIN), async (req, res, next) => {
  try {
    await prisma.holiday.delete({ where: { id: Number(req.params.id) } });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

lessonsRouter.post("/generate", requireRole(Role.DIRECTOR, Role.ADMIN), async (req, res, next) => {
  try {
    const { from, to } = z.object({ from: z.string(), to: z.string() }).parse(req.body);
    const count = await generateLessonsForRange(new Date(from), new Date(to));
    res.json({ createdCount: count });
  } catch (err) {
    next(err);
  }
});

lessonsRouter.get("/unmarked", requireRole(Role.DIRECTOR, Role.ADMIN), async (_req, res, next) => {
  try {
    const today = toDateOnly(new Date(`${getTashkentNow().dateStr}T00:00:00.000Z`));
    const lessons = await prisma.lesson.findMany({
      where: {
        date: { lte: today },
        status: LessonStatus.SCHEDULED,
      },
      include: {
        group: {
          include: {
            teacher: { select: { id: true, fullName: true } },
            _count: { select: { enrollments: { where: { leftAt: null } } } },
          },
        },
        _count: { select: { attendances: true } },
      },
      orderBy: [{ date: "desc" }, { startTime: "asc" }],
      take: 50,
    });
    res.json(lessons);
  } catch (err) {
    next(err);
  }
});

lessonsRouter.get("/", async (req, res, next) => {
  try {
    const todayStr = getTashkentNow().dateStr;
    const fromStr = (req.query.from as string) || todayStr;
    const toStr = (req.query.to as string) || fromStr;
    const groupId = req.query.groupId ? Number(req.query.groupId) : undefined;
    const isTeacher = req.user!.role === Role.TEACHER;

    const from = toDateOnly(new Date(fromStr));
    const to = toDateOnly(new Date(toStr));

    // Auto-generate lessons for requested range if needed
    await generateLessonsForRange(from, to);

    const lessons = await prisma.lesson.findMany({
      where: {
        date: { gte: from, lte: to },
        ...(groupId ? { groupId } : {}),
        ...(isTeacher ? { group: { teacherId: req.user!.id } } : {}),
      },
      include: {
        group: {
          include: {
            course: { select: { id: true, name: true } },
            teacher: { select: { id: true, fullName: true } },
            _count: { select: { enrollments: { where: { leftAt: null } } } },
          },
        },
        _count: { select: { attendances: true } },
      },
      orderBy: [{ date: "asc" }, { startTime: "asc" }],
    });

    res.json(lessons);
  } catch (err) {
    next(err);
  }
});

lessonsRouter.get("/:id", async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const isTeacher = req.user!.role === Role.TEACHER;

    const lesson = await prisma.lesson.findUnique({
      where: { id },
      include: {
        group: {
          include: {
            course: true,
            teacher: { select: { id: true, fullName: true } },
            enrollments: {
              where: { leftAt: null },
              include: { student: true },
              orderBy: { student: { fullName: "asc" } },
            },
          },
        },
        attendances: true,
        grades: true,
      },
    });

    if (!lesson) throw new HttpError(404, "Dars topilmadi");
    if (isTeacher && lesson.group.teacherId !== req.user!.id) {
      throw new HttpError(403, "Boshqa o'qituvchining darsini ko'rish mumkin emas");
    }

    const isLessonTimeNow = isWithinLessonTime(lesson);

    if (isTeacher) {
      return res.json({
        ...lesson,
        isLessonTimeNow,
        group: {
          ...lesson.group,
          enrollments: lesson.group.enrollments.map((e) => ({
            ...e,
            student: { ...e.student, phone: "***" },
          })),
        },
      });
    }

    res.json({ ...lesson, isLessonTimeNow });
  } catch (err) {
    next(err);
  }
});

lessonsRouter.patch("/:id", requireRole(Role.DIRECTOR, Role.ADMIN), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const data = z
      .object({
        status: z.nativeEnum(LessonStatus).optional(),
        rescheduledTo: z.string().nullable().optional(),
        startTime: z.string().optional(),
        endTime: z.string().optional(),
        note: z.string().nullable().optional(),
      })
      .parse(req.body);

    const existing = await prisma.lesson.findUnique({
      where: { id },
      include: {
        group: {
          include: {
            enrollments: {
              where: { leftAt: null },
              include: { student: { include: { guardians: true } } },
            },
          },
        },
      },
    });
    if (!existing) throw new HttpError(404, "Dars topilmadi");

    const updated = await prisma.lesson.update({
      where: { id },
      data: {
        ...(data.status !== undefined ? { status: data.status } : {}),
        ...(data.rescheduledTo !== undefined
          ? { rescheduledTo: data.rescheduledTo ? new Date(data.rescheduledTo) : null }
          : {}),
        ...(data.startTime !== undefined ? { startTime: data.startTime } : {}),
        ...(data.endTime !== undefined ? { endTime: data.endTime } : {}),
        ...(data.note !== undefined ? { note: data.note } : {}),
      },
    });

    if (data.status === LessonStatus.CANCELLED && existing.status !== LessonStatus.CANCELLED) {
      const dateStr = existing.date.toISOString().slice(0, 10);
      for (const e of existing.group.enrollments) {
        const guardian = e.student.guardians[0];
        if (guardian) {
          await queueNotification({
            recipientName: guardian.fullName,
            recipientPhone: guardian.phone,
            telegramChatId: guardian.telegramChatId,
            type: NotificationType.LESSON_CANCELLED,
            text: `Hurmatli ota-ona, ${existing.group.name} guruhining ${dateStr} (${existing.startTime}) darsi bekor qilindi.`,
          });
        }
      }
      processNotificationQueue().catch(() => {});
    }

    await logAudit({
      userId: req.user!.id,
      action: "UPDATE",
      entity: "Lesson",
      entityId: id,
      oldValue: { status: existing.status },
      newValue: updated,
    });

    res.json(updated);
  } catch (err) {
    next(err);
  }
});

const attendancePayloadSchema = z.object({
  records: z.array(
    z.object({
      studentId: z.number().int(),
      status: z.nativeEnum(AttendanceStatus),
      homeworkScore: z.number().int().min(0).max(100).nullable().optional(),
      testScore: z.number().int().min(0).max(100).nullable().optional(),
      note: z.string().nullable().optional(),
    })
  ),
});

lessonsRouter.put("/:id/attendance", async (req, res, next) => {
  try {
    const lessonId = Number(req.params.id);
    const { records } = attendancePayloadSchema.parse(req.body);

    const lesson = await prisma.lesson.findUnique({
      where: { id: lessonId },
      include: { group: true },
    });
    if (!lesson) throw new HttpError(404, "Dars topilmadi");

    if (req.user!.role === Role.TEACHER && lesson.group.teacherId !== req.user!.id) {
      throw new HttpError(403, "Faqat o'z guruhingizga davomat belgilay olasiz");
    }

    if (lesson.status === LessonStatus.CANCELLED) {
      throw new HttpError(400, "Bekor qilingan darsga yo'qlama qilib bo'lmaydi");
    }

    if (req.user!.role === Role.TEACHER && !isWithinLessonTime(lesson)) {
      const lessonDate = lesson.date.toISOString().slice(0, 10);
      throw new HttpError(
        403,
        `Hozir dars vaqti emas! Yo'qlama faqat dars vaqtida (${lessonDate} ${lesson.startTime}–${lesson.endTime}) amal qiladi.`
      );
    }

    const dateStr = lesson.date.toISOString().slice(0, 10);
    const timeStr = `${lesson.startTime}-${lesson.endTime}`;
    let queuedCount = 0;

    for (const rec of records) {
      const existingAtt = await prisma.attendance.findUnique({
        where: { lessonId_studentId: { lessonId, studentId: rec.studentId } },
      });

      const student = await prisma.student.findUnique({
        where: { id: rec.studentId },
        include: { guardians: true },
      });
      if (!student) continue;

      const prevNotified = existingAtt?.notifiedStatus ?? null;
      const shouldNotifyFirstTime = prevNotified === null;
      const shouldNotifyCorrection = prevNotified !== null && prevNotified !== rec.status;

      let nextNotifiedStatus = prevNotified;
      let nextNotifiedAt = existingAtt?.notifiedAt ?? null;

      if (shouldNotifyFirstTime || shouldNotifyCorrection) {
        const template = await getAttendanceTemplate(rec.status);
        let text = formatTemplate(template, {
          fullName: student.fullName,
          date: dateStr,
          groupName: lesson.group.name,
          time: timeStr,
        });
        if (shouldNotifyCorrection) {
          text = `Tuzatish: ${text}`;
        }

        const guardian = student.guardians[0];
        if (guardian) {
          await queueNotification({
            recipientName: guardian.fullName,
            recipientPhone: guardian.phone,
            telegramChatId: guardian.telegramChatId,
            type: NotificationType.ATTENDANCE,
            text,
          });
          queuedCount++;
        }
        nextNotifiedStatus = rec.status;
        nextNotifiedAt = new Date();
      }

      await prisma.attendance.upsert({
        where: { lessonId_studentId: { lessonId, studentId: rec.studentId } },
        create: {
          lessonId,
          studentId: rec.studentId,
          status: rec.status,
          notifiedStatus: nextNotifiedStatus,
          notifiedAt: nextNotifiedAt,
        },
        update: {
          status: rec.status,
          notifiedStatus: nextNotifiedStatus,
          notifiedAt: nextNotifiedAt,
        },
      });

      if (
        rec.homeworkScore !== undefined ||
        rec.testScore !== undefined ||
        rec.note !== undefined
      ) {
        await prisma.grade.upsert({
          where: { lessonId_studentId: { lessonId, studentId: rec.studentId } },
          create: {
            lessonId,
            studentId: rec.studentId,
            homeworkScore: rec.homeworkScore ?? null,
            testScore: rec.testScore ?? null,
            note: rec.note ?? null,
          },
          update: {
            homeworkScore: rec.homeworkScore ?? null,
            testScore: rec.testScore ?? null,
            note: rec.note ?? null,
          },
        });
      }
    }

    if (lesson.status === LessonStatus.SCHEDULED) {
      await prisma.lesson.update({
        where: { id: lessonId },
        data: { status: LessonStatus.COMPLETED },
      });
    }

    // Async queue flush — never blocks attendance saving!
    processNotificationQueue().catch(() => {});

    res.json({ ok: true, savedCount: records.length, queuedNotifications: queuedCount });
  } catch (err) {
    next(err);
  }
});
