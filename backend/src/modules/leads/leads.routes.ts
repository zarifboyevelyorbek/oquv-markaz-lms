import { Router } from "express";
import { z } from "zod";
import { LeadStatus, Role } from "../../generated/prisma/client";
import { logAudit } from "../../lib/audit";
import { HttpError } from "../../lib/httpError";
import { normalizePhone } from "../../lib/phone";
import { prisma } from "../../lib/prisma";
import { requireAuth, requireRole } from "../../middleware/auth";

export const leadsRouter = Router();

leadsRouter.use(requireAuth, requireRole(Role.DIRECTOR, Role.ADMIN));

leadsRouter.get("/", async (req, res, next) => {
  try {
    const status = req.query.status as LeadStatus | undefined;
    const search = (req.query.search as string | undefined)?.trim();

    const leads = await prisma.lead.findMany({
      where: {
        ...(status ? { status } : {}),
        ...(search
          ? {
              OR: [
                { fullName: { contains: search, mode: "insensitive" } },
                { phone: { contains: search } },
              ],
            }
          : {}),
      },
      include: { course: { select: { id: true, name: true } } },
      orderBy: { createdAt: "desc" },
    });
    res.json(leads);
  } catch (err) {
    next(err);
  }
});

const leadSchema = z.object({
  fullName: z.string().min(2),
  phone: z.string().min(7),
  courseId: z.number().int().nullable().optional(),
  source: z.string().nullable().optional(),
  status: z.nativeEnum(LeadStatus).optional(),
  nextCallAt: z.string().nullable().optional(),
  note: z.string().nullable().optional(),
});

leadsRouter.post("/", async (req, res, next) => {
  try {
    const data = leadSchema.parse(req.body);
    const created = await prisma.lead.create({
      data: {
        fullName: data.fullName,
        phone: normalizePhone(data.phone),
        courseId: data.courseId ?? null,
        source: data.source ?? null,
        status: data.status ?? LeadStatus.NEW,
        nextCallAt: data.nextCallAt ? new Date(data.nextCallAt) : null,
        note: data.note ?? null,
      },
      include: { course: { select: { id: true, name: true } } },
    });

    await logAudit({
      userId: req.user!.id,
      action: "CREATE",
      entity: "Lead",
      entityId: created.id,
      newValue: created,
    });

    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

leadsRouter.patch("/:id", async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const data = leadSchema.partial().parse(req.body);
    const existing = await prisma.lead.findUnique({ where: { id } });
    if (!existing) throw new HttpError(404, "Lid topilmadi");

    const updated = await prisma.lead.update({
      where: { id },
      data: {
        ...(data.fullName !== undefined ? { fullName: data.fullName } : {}),
        ...(data.phone !== undefined ? { phone: normalizePhone(data.phone) } : {}),
        ...(data.courseId !== undefined ? { courseId: data.courseId } : {}),
        ...(data.source !== undefined ? { source: data.source } : {}),
        ...(data.status !== undefined ? { status: data.status } : {}),
        ...(data.nextCallAt !== undefined
          ? { nextCallAt: data.nextCallAt ? new Date(data.nextCallAt) : null }
          : {}),
        ...(data.note !== undefined ? { note: data.note } : {}),
      },
      include: { course: { select: { id: true, name: true } } },
    });

    await logAudit({
      userId: req.user!.id,
      action: "UPDATE",
      entity: "Lead",
      entityId: id,
      oldValue: existing,
      newValue: updated,
    });

    res.json(updated);
  } catch (err) {
    next(err);
  }
});

const convertSchema = z.object({
  guardianName: z.string().optional(),
  guardianPhone: z.string().optional(),
  groupId: z.number().int().optional(),
});

leadsRouter.post("/:id/convert", async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const body = convertSchema.parse(req.body ?? {});

    const lead = await prisma.lead.findUnique({ where: { id } });
    if (!lead) throw new HttpError(404, "Lid topilmadi");
    if (lead.convertedStudentId) {
      throw new HttpError(400, "Bu lid allaqachon o'quvchiga aylantirilgan");
    }

    const result = await prisma.$transaction(async (tx) => {
      const student = await tx.student.create({
        data: {
          fullName: lead.fullName,
          phone: lead.phone,
          note: lead.note,
          guardians: body.guardianPhone
            ? {
                create: {
                  fullName: body.guardianName || "Ota-ona",
                  phone: normalizePhone(body.guardianPhone),
                },
              }
            : undefined,
        },
        include: { guardians: true },
      });

      if (body.groupId) {
        await tx.enrollment.create({
          data: {
            studentId: student.id,
            groupId: body.groupId,
            joinedAt: new Date(),
          },
        });
      }

      await tx.lead.update({
        where: { id: lead.id },
        data: {
          status: LeadStatus.ENROLLED,
          convertedStudentId: student.id,
        },
      });

      return student;
    });

    await logAudit({
      userId: req.user!.id,
      action: "CONVERT_LEAD",
      entity: "Lead",
      entityId: id,
      newValue: { studentId: result.id },
    });

    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
});
