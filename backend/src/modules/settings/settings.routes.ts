import { Router } from "express";
import { z } from "zod";
import { Role } from "../../generated/prisma/client";
import { logAudit } from "../../lib/audit";
import { prisma } from "../../lib/prisma";
import { requireAuth, requireRole } from "../../middleware/auth";

export const settingsRouter = Router();

settingsRouter.use(requireAuth, requireRole(Role.DIRECTOR));

settingsRouter.get("/", async (_req, res, next) => {
  try {
    const rows = await prisma.setting.findMany();
    const map: Record<string, string> = {};
    for (const r of rows) map[r.key] = r.value;
    res.json(map);
  } catch (err) {
    next(err);
  }
});

settingsRouter.put("/", async (req, res, next) => {
  try {
    const data = z.record(z.string(), z.string()).parse(req.body);
    for (const [key, value] of Object.entries(data)) {
      await prisma.setting.upsert({
        where: { key },
        create: { key, value },
        update: { value },
      });
    }

    await logAudit({
      userId: req.user!.id,
      action: "UPDATE_SETTINGS",
      entity: "Setting",
      newValue: data,
    });

    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

settingsRouter.get("/audit-logs", async (_req, res, next) => {
  try {
    const logs = await prisma.auditLog.findMany({
      include: { user: { select: { id: true, fullName: true, role: true } } },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    res.json(logs);
  } catch (err) {
    next(err);
  }
});
