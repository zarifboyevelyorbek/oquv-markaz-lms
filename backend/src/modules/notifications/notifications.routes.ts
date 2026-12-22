import { Router } from "express";
import { z } from "zod";
import { NotificationStatus, NotificationType, Role } from "../../generated/prisma/client";
import { prisma } from "../../lib/prisma";
import { requireAuth, requireRole } from "../../middleware/auth";
import { processNotificationQueue, queueNotification } from "./notification.service";

export const notificationsRouter = Router();

notificationsRouter.use(requireAuth, requireRole(Role.DIRECTOR, Role.ADMIN));

notificationsRouter.get("/", async (req, res, next) => {
  try {
    const status = req.query.status as NotificationStatus | undefined;
    const notifications = await prisma.notification.findMany({
      where: status ? { status } : undefined,
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    res.json(notifications);
  } catch (err) {
    next(err);
  }
});

notificationsRouter.post("/broadcast", async (req, res, next) => {
  try {
    const data = z
      .object({
        groupId: z.number().int().nullable().optional(),
        text: z.string().min(3),
      })
      .parse(req.body);

    const students = await prisma.student.findMany({
      where: {
        isArchived: false,
        status: "ACTIVE",
        ...(data.groupId
          ? { enrollments: { some: { groupId: data.groupId, leftAt: null } } }
          : {}),
      },
      include: { guardians: true },
    });

    let count = 0;
    const seenPhones = new Set<string>();
    for (const s of students) {
      const g = s.guardians[0];
      if (!g || seenPhones.has(g.phone)) continue;
      seenPhones.add(g.phone);
      await queueNotification({
        recipientName: g.fullName,
        recipientPhone: g.phone,
        telegramChatId: g.telegramChatId,
        type: NotificationType.BROADCAST,
        text: data.text,
      });
      count++;
    }

    processNotificationQueue(50).catch(() => {});
    res.json({ queuedCount: count });
  } catch (err) {
    next(err);
  }
});

notificationsRouter.post("/process", async (_req, res, next) => {
  try {
    const sent = await processNotificationQueue(50);
    res.json({ sent });
  } catch (err) {
    next(err);
  }
});

notificationsRouter.post("/:id/retry", async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    await prisma.notification.update({
      where: { id },
      data: { status: NotificationStatus.PENDING },
    });
    const sent = await processNotificationQueue(10);
    res.json({ sent });
  } catch (err) {
    next(err);
  }
});
