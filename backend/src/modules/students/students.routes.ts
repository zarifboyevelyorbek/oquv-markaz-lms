import { Router } from "express";
import { z } from "zod";
import { sendTelegramText } from "../../bot/telegram";
import { Role, StudentStatus } from "../../generated/prisma/client";
import { logAudit } from "../../lib/audit";
import { HttpError } from "../../lib/httpError";
import { normalizePhone } from "../../lib/phone";
import { prisma } from "../../lib/prisma";
import { requireAuth, requireRole } from "../../middleware/auth";

export const studentsRouter = Router();

studentsRouter.use(requireAuth);

export async function calculateStudentBalance(studentId: number) {
  const enrollments = await prisma.enrollment.findMany({
    where: { studentId },
    include: {
      group: { select: { id: true, name: true } },
      invoices: true,
    },
  });

  const payments = await prisma.payment.findMany({
    where: {
      studentId,
      voidedAt: null,
      isHistorical: false,
    },
  });

  const initialBalance = enrollments.reduce((acc, e) => acc + e.initialBalance, 0);
  const totalInvoiced = enrollments.reduce(
    (acc, e) => acc + e.invoices.reduce((s, inv) => s + inv.amount, 0),
    0
  );
  const totalPaid = payments.reduce((acc, p) => acc + p.amount, 0);
  const debt = initialBalance + totalInvoiced - totalPaid;

  return {
    initialBalance,
    totalInvoiced,
    totalPaid,
    debt, // positive = qarzdor, negative = oldindan to'lov
  };
}

studentsRouter.get("/", async (req, res, next) => {
  try {
    const search = (req.query.search as string | undefined)?.trim();
    const status = req.query.status as StudentStatus | undefined;
    const groupId = req.query.groupId ? Number(req.query.groupId) : undefined;
    const includeArchived = req.query.includeArchived === "true";
    const isTeacher = req.user!.role === Role.TEACHER;

    const students = await prisma.student.findMany({
      where: {
        ...(!includeArchived ? { isArchived: false } : {}),
        ...(status ? { status } : {}),
        ...(search
          ? {
              OR: [
                { fullName: { contains: search, mode: "insensitive" } },
                ...(!isTeacher ? [{ phone: { contains: search } }] : []),
              ],
            }
          : {}),
        ...(groupId
          ? {
              enrollments: {
                some: { groupId, leftAt: null },
              },
            }
          : {}),
        ...(isTeacher
          ? {
              enrollments: {
                some: {
                  leftAt: null,
                  group: { teacherId: req.user!.id },
                },
              },
            }
          : {}),
      },
      include: {
        guardians: true,
        enrollments: {
          where: { leftAt: null },
          include: {
            group: { select: { id: true, name: true, teacherId: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    if (isTeacher) {
      return res.json(
        students.map((s) => ({
          ...s,
          phone: "***",
          guardians: s.guardians.map((g) => ({ ...g, phone: "***" })),
        }))
      );
    }

    res.json(students);
  } catch (err) {
    next(err);
  }
});

studentsRouter.get("/:id", async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const isTeacher = req.user!.role === Role.TEACHER;

    const student = await prisma.student.findUnique({
      where: { id },
      include: {
        guardians: true,
        enrollments: {
          include: {
            group: {
              include: {
                course: true,
                teacher: { select: { id: true, fullName: true } },
                scheduleSlots: true,
              },
            },
            invoices: { orderBy: { period: "desc" } },
          },
          orderBy: { joinedAt: "desc" },
        },
        attendances: {
          include: {
            lesson: {
              include: { group: { select: { id: true, name: true } } },
            },
          },
          orderBy: { lesson: { date: "desc" } },
          take: 50,
        },
        grades: {
          include: {
            lesson: {
              include: { group: { select: { id: true, name: true } } },
            },
          },
          orderBy: { lesson: { date: "desc" } },
          take: 50,
        },
        payments: {
          where: isTeacher ? { id: -1 } : undefined,
          include: {
            account: { select: { id: true, name: true } },
            receivedBy: { select: { id: true, fullName: true } },
          },
          orderBy: { paidAt: "desc" },
        },
      },
    });

    if (!student) throw new HttpError(404, "O'quvchi topilmadi");

    if (isTeacher) {
      const hasAccess = student.enrollments.some(
        (e) => e.group.teacherId === req.user!.id && !e.leftAt
      );
      if (!hasAccess) {
        throw new HttpError(403, "Faqat o'z guruhingizdagi o'quvchilarni ko'rishingiz mumkin");
      }
      return res.json({
        ...student,
        phone: "***",
        guardians: student.guardians.map((g) => ({ ...g, phone: "***" })),
        payments: [],
        balance: null,
      });
    }

    const balance = await calculateStudentBalance(id);
    res.json({ ...student, balance });
  } catch (err) {
    next(err);
  }
});

studentsRouter.get("/:id/balance", requireRole(Role.DIRECTOR, Role.ADMIN), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const balance = await calculateStudentBalance(id);
    res.json(balance);
  } catch (err) {
    next(err);
  }
});

const studentSchema = z.object({
  fullName: z.string().min(2),
  birthDate: z.string().nullable().optional(),
  phone: z.string().min(7),
  status: z.nativeEnum(StudentStatus).optional(),
  note: z.string().nullable().optional(),
  guardianName: z.string().optional(),
  guardianPhone: z.string().optional(),
  force: z.boolean().optional(),
});

studentsRouter.post("/", requireRole(Role.DIRECTOR, Role.ADMIN), async (req, res, next) => {
  try {
    const data = studentSchema.parse(req.body);
    const normPhone = normalizePhone(data.phone);

    if (!data.force) {
      const duplicate = await prisma.student.findFirst({
        where: {
          fullName: { equals: data.fullName.trim(), mode: "insensitive" },
          phone: normPhone,
        },
      });
      if (duplicate) {
        return res.status(409).json({
          error: "Bu ism va telefon raqamli o'quvchi tizimda mavjud",
          code: "DUPLICATE_STUDENT",
          existing: duplicate,
        });
      }
    }

    let existingChatId: string | null = null;
    if (data.guardianPhone) {
      const existingGuardian = await prisma.guardian.findFirst({
        where: { phone: normalizePhone(data.guardianPhone), telegramChatId: { not: null } },
        select: { telegramChatId: true },
      });
      existingChatId = existingGuardian?.telegramChatId ?? null;
    }

    const created = await prisma.student.create({
      data: {
        fullName: data.fullName.trim(),
        birthDate: data.birthDate ? new Date(data.birthDate) : null,
        phone: normPhone,
        status: data.status ?? StudentStatus.ACTIVE,
        note: data.note ?? null,
        guardians: data.guardianPhone
          ? {
              create: {
                fullName: data.guardianName?.trim() || "Ota-ona",
                phone: normalizePhone(data.guardianPhone),
                telegramChatId: existingChatId,
              },
            }
          : undefined,
      },
      include: { guardians: true },
    });

    await logAudit({
      userId: req.user!.id,
      action: "CREATE",
      entity: "Student",
      entityId: created.id,
      newValue: created,
    });

    if (existingChatId) {
      sendTelegramText(
        existingChatId,
        `✅ Farzandingiz ${created.fullName} ro'yxatdan o'tdi! Endi davomat va to'lov xabarlari shu yerga keladi.`
      ).catch(() => {});
    }

    res.status(201).json({ ...created, telegramActive: Boolean(existingChatId) });
  } catch (err) {
    next(err);
  }
});

studentsRouter.patch("/:id", requireRole(Role.DIRECTOR, Role.ADMIN), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const data = studentSchema.partial().parse(req.body);
    const existing = await prisma.student.findUnique({
      where: { id },
      include: { guardians: true },
    });
    if (!existing) throw new HttpError(404, "O'quvchi topilmadi");

    const updated = await prisma.student.update({
      where: { id },
      data: {
        ...(data.fullName !== undefined ? { fullName: data.fullName.trim() } : {}),
        ...(data.birthDate !== undefined
          ? { birthDate: data.birthDate ? new Date(data.birthDate) : null }
          : {}),
        ...(data.phone !== undefined ? { phone: normalizePhone(data.phone) } : {}),
        ...(data.status !== undefined ? { status: data.status } : {}),
        ...(data.note !== undefined ? { note: data.note } : {}),
      },
      include: { guardians: true },
    });

    if (data.guardianPhone) {
      const gPhone = normalizePhone(data.guardianPhone);
      if (existing.guardians.length > 0) {
        await prisma.guardian.update({
          where: { id: existing.guardians[0].id },
          data: {
            fullName: data.guardianName?.trim() || existing.guardians[0].fullName,
            phone: gPhone,
          },
        });
      } else {
        await prisma.guardian.create({
          data: {
            studentId: id,
            fullName: data.guardianName?.trim() || "Ota-ona",
            phone: gPhone,
          },
        });
      }
    }

    await logAudit({
      userId: req.user!.id,
      action: "UPDATE",
      entity: "Student",
      entityId: id,
      oldValue: existing,
      newValue: updated,
    });

    const finalStudent = await prisma.student.findUnique({
      where: { id },
      include: { guardians: true },
    });
    res.json(finalStudent);
  } catch (err) {
    next(err);
  }
});

studentsRouter.post("/:id/archive", requireRole(Role.DIRECTOR, Role.ADMIN), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const existing = await prisma.student.findUnique({ where: { id } });
    if (!existing) throw new HttpError(404, "O'quvchi topilmadi");

    const updated = await prisma.student.update({
      where: { id },
      data: {
        isArchived: true,
        status: existing.status === StudentStatus.ACTIVE ? StudentStatus.LEFT : existing.status,
      },
    });

    await logAudit({
      userId: req.user!.id,
      action: "ARCHIVE",
      entity: "Student",
      entityId: id,
    });

    res.json(updated);
  } catch (err) {
    next(err);
  }
});
