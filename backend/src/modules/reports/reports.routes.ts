import { Router } from "express";
import * as XLSX from "xlsx";
import { AttendanceStatus, GroupStatus, LeadStatus, Role } from "../../generated/prisma/client";
import { prisma } from "../../lib/prisma";
import { requireAuth, requireRole } from "../../middleware/auth";

export const reportsRouter = Router();

reportsRouter.use(requireAuth);

reportsRouter.get("/dashboard", async (req, res, next) => {
  try {
    const now = new Date();
    const todayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const todayEnd = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 23, 59, 59, 999));
    const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    const monthEnd = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0, 23, 59, 59, 999));

    const isTeacher = req.user!.role === Role.TEACHER;

    const todayLessons = await prisma.lesson.findMany({
      where: {
        date: todayStart,
        ...(isTeacher ? { group: { teacherId: req.user!.id } } : {}),
      },
      include: {
        group: {
          include: {
            course: { select: { name: true } },
            teacher: { select: { fullName: true } },
            _count: { select: { enrollments: { where: { leftAt: null } } } },
          },
        },
        _count: { select: { attendances: true } },
      },
      orderBy: { startTime: "asc" },
    });

    if (isTeacher) {
      return res.json({
        todayLessons,
        myGroupsCount: await prisma.group.count({
          where: { teacherId: req.user!.id, status: GroupStatus.ACTIVE },
        }),
      });
    }

    const todayPayments = await prisma.payment.aggregate({
      where: { voidedAt: null, isHistorical: false, paidAt: { gte: todayStart, lte: todayEnd } },
      _sum: { amount: true },
    });

    const todayAbsentCount = await prisma.attendance.count({
      where: {
        status: AttendanceStatus.ABSENT,
        lesson: { date: todayStart },
      },
    });

    const activeStudentsCount = await prisma.student.count({
      where: { isArchived: false, status: "ACTIVE" },
    });

    const newStudentsThisMonth = await prisma.student.count({
      where: { createdAt: { gte: monthStart, lte: monthEnd } },
    });

    const leftStudentsThisMonth = await prisma.enrollment.count({
      where: { leftAt: { gte: monthStart, lte: monthEnd } },
    });

    const totalLeads = await prisma.lead.count();
    const enrolledLeads = await prisma.lead.count({ where: { status: LeadStatus.ENROLLED } });
    const leadConversionRate = totalLeads > 0 ? Math.round((enrolledLeads / totalLeads) * 100) : 0;

    const groups = await prisma.group.findMany({
      where: { status: GroupStatus.ACTIVE },
      include: {
        _count: { select: { enrollments: { where: { leftAt: null } } } },
      },
    });
    const groupFillRates = groups.map((g) => ({
      id: g.id,
      name: g.name,
      current: g._count.enrollments,
      max: g.maxStudents,
      percent: g.maxStudents > 0 ? Math.round((g._count.enrollments / g.maxStudents) * 100) : 0,
    }));

    const students = await prisma.student.findMany({
      where: { isArchived: false },
      include: {
        enrollments: { include: { invoices: true } },
        payments: { where: { voidedAt: null, isHistorical: false } },
      },
    });

    let debtorsCount = 0;
    let totalDebt = 0;
    for (const s of students) {
      const init = s.enrollments.reduce((a, e) => a + e.initialBalance, 0);
      const inv = s.enrollments.reduce((a, e) => a + e.invoices.reduce((x, i) => x + i.amount, 0), 0);
      const paid = s.payments.reduce((a, p) => a + p.amount, 0);
      const debt = init + inv - paid;
      if (debt > 0) {
        debtorsCount++;
        totalDebt += debt;
      }
    }

    res.json({
      todayLessons,
      todayRevenue: todayPayments._sum.amount || 0,
      todayAbsentCount,
      activeStudentsCount,
      newStudentsThisMonth,
      leftStudentsThisMonth,
      debtorsCount,
      totalDebt,
      totalLeads,
      enrolledLeads,
      leadConversionRate,
      groupFillRates,
    });
  } catch (err) {
    next(err);
  }
});

reportsRouter.get("/export/:type", requireRole(Role.DIRECTOR, Role.ADMIN), async (req, res, next) => {
  try {
    const type = req.params.type;
    let rows: Record<string, unknown>[] = [];

    if (type === "students") {
      const students = await prisma.student.findMany({
        where: { isArchived: false },
        include: { guardians: true, enrollments: { where: { leftAt: null }, include: { group: true } } },
      });
      rows = students.map((s) => ({
        ID: s.id,
        "F.I.Sh.": s.fullName,
        Telefon: s.phone,
        Holat: s.status,
        "Ota-ona": s.guardians[0]?.fullName || "",
        "Ota-ona telefoni": s.guardians[0]?.phone || "",
        Guruhlar: s.enrollments.map((e) => e.group.name).join(", "),
      }));
    } else if (type === "debtors") {
      const students = await prisma.student.findMany({
        where: { isArchived: false },
        include: {
          guardians: true,
          enrollments: { include: { invoices: true, group: true } },
          payments: { where: { voidedAt: null, isHistorical: false } },
        },
      });
      rows = students
        .map((s) => {
          const init = s.enrollments.reduce((a, e) => a + e.initialBalance, 0);
          const inv = s.enrollments.reduce((a, e) => a + e.invoices.reduce((x, i) => x + i.amount, 0), 0);
          const paid = s.payments.reduce((a, p) => a + p.amount, 0);
          return {
            "F.I.Sh.": s.fullName,
            Telefon: s.phone,
            "Ota-ona telefoni": s.guardians[0]?.phone || "",
            Guruhlar: s.enrollments.filter((e) => !e.leftAt).map((e) => e.group.name).join(", "),
            "Qarz (so'm)": init + inv - paid,
          };
        })
        .filter((r) => r["Qarz (so'm)"] > 0);
    } else if (type === "payments") {
      const payments = await prisma.payment.findMany({
        where: { voidedAt: null },
        include: { student: true, account: true, receivedBy: true },
        orderBy: { paidAt: "desc" },
      });
      rows = payments.map((p) => ({
        ID: p.id,
        "O'quvchi": p.student.fullName,
        "Summa (so'm)": p.amount,
        Usul: p.method,
        Hisob: p.account.name,
        Oy: p.period || "",
        Sana: p.paidAt.toISOString().slice(0, 10),
        "Qabul qildi": p.receivedBy.fullName,
      }));
    }

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, "Hisobot");
    const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });

    res.setHeader("Content-Disposition", `attachment; filename="${type}.xlsx"`);
    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    res.send(buf);
  } catch (err) {
    next(err);
  }
});
