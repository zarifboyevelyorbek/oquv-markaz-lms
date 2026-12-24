import fs from "node:fs";
import path from "node:path";
import compression from "compression";
import cors from "cors";
import express from "express";
import { errorHandler } from "./middleware/errorHandler";
import { authRouter } from "./modules/auth/auth.routes";
import { coursesRouter } from "./modules/courses/courses.routes";
import { financeRouter } from "./modules/finance/finance.routes";
import { groupsRouter } from "./modules/groups/groups.routes";
import { importRouter } from "./modules/import/import.routes";
import { invoicesRouter } from "./modules/invoices/invoices.routes";
import { leadsRouter } from "./modules/leads/leads.routes";
import { lessonsRouter } from "./modules/lessons/lessons.routes";
import { notificationsRouter } from "./modules/notifications/notifications.routes";
import { paymentsRouter } from "./modules/payments/payments.routes";
import { reportsRouter } from "./modules/reports/reports.routes";
import { salariesRouter } from "./modules/salaries/salaries.routes";
import { settingsRouter } from "./modules/settings/settings.routes";
import { studentsRouter } from "./modules/students/students.routes";
import { usersRouter } from "./modules/users/users.routes";

export function createApp() {
  const app = express();
  app.use(compression());
  app.use(cors());
  app.use(express.json());

  app.get("/api/v1/health", (_req, res) => {
    res.json({ ok: true, service: "oquv-markaz-lms" });
  });

  app.use("/api/v1/auth", authRouter);
  app.use("/api/v1/users", usersRouter);
  app.use("/api/v1/leads", leadsRouter);
  app.use("/api/v1/students", studentsRouter);
  app.use("/api/v1/courses", coursesRouter);
  app.use("/api/v1/groups", groupsRouter);
  app.use("/api/v1/lessons", lessonsRouter);
  app.use("/api/v1/invoices", invoicesRouter);
  app.use("/api/v1/payments", paymentsRouter);
  app.use("/api/v1/finance", financeRouter);
  app.use("/api/v1/salaries", salariesRouter);
  app.use("/api/v1/notifications", notificationsRouter);
  app.use("/api/v1/reports", reportsRouter);
  app.use("/api/v1/import", importRouter);
  app.use("/api/v1/settings", settingsRouter);

  const frontendDist = path.resolve(__dirname, "../../frontend/dist");
  if (fs.existsSync(frontendDist)) {
    app.use(
      "/assets",
      express.static(path.join(frontendDist, "assets"), { maxAge: "1y", immutable: true })
    );
    app.use(express.static(frontendDist, { maxAge: "1h" }));
    app.get("/{*splat}", (_req, res) => {
      res.sendFile(path.join(frontendDist, "index.html"));
    });
  }

  app.use(errorHandler);
  return app;
}
