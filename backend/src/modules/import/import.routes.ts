import bcrypt from "bcryptjs";
import { Router } from "express";
import multer from "multer";
import * as XLSX from "xlsx";
import { DiscountType, PaymentMethod, Role, SalaryMethod } from "../../generated/prisma/client";
import { logAudit } from "../../lib/audit";
import { HttpError } from "../../lib/httpError";
import { isValidUzPhone, normalizePhone } from "../../lib/phone";
import { prisma } from "../../lib/prisma";
import { requireAuth, requireRole } from "../../middleware/auth";

export const importRouter = Router();
const upload = multer({ storage: multer.memoryStorage() });

importRouter.use(requireAuth, requireRole(Role.DIRECTOR, Role.ADMIN));

const DAY_MAP: Record<string, number> = {
  du: 1, dushanba: 1, mon: 1,
  se: 2, seshanba: 2, tue: 2,
  ch: 3, chorshanba: 3, wed: 3,
  pa: 4, payshanba: 4, thu: 4,
  ju: 5, juma: 5, fri: 5,
  sh: 6, shanba: 6, sat: 6,
  ya: 7, yakshanba: 7, sun: 7,
};

function parseDays(raw: string): number[] {
  return String(raw || "")
    .split(/[,\s/]+/)
    .map((s) => DAY_MAP[s.trim().toLowerCase()])
    .filter((n): n is number => Boolean(n));
}

importRouter.post("/", upload.single("file"), async (req, res, next) => {
  try {
    const type = String(req.body.type || req.query.type || "");
    const dryRun = String(req.body.dryRun ?? req.query.dryRun ?? "true") !== "false";

    if (!req.file) throw new HttpError(400, "Excel fayl yuklanmadi");

    const wb = XLSX.read(req.file.buffer, { type: "buffer" });
    const sheet = wb.Sheets[wb.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "" });

    const errors: { row: number; message: string }[] = [];
    const validRows: Record<string, unknown>[] = [];

    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const rowNum = i + 2;

      if (type === "teachers") {
        const ism = String(r.ism || r.fullName || "").trim();
        const telefon = normalizePhone(String(r.telefon || r.phone || ""));
        if (!ism) errors.push({ row: rowNum, message: "Ism bo'sh" });
        else if (!isValidUzPhone(telefon)) errors.push({ row: rowNum, message: `Telefon noto'g'ri: ${telefon}` });
        else validRows.push({ ...r, ism, telefon });
      } else if (type === "courses") {
        const nom = String(r.nom || r.name || "").trim();
        const narx = Number(r["oylik narx"] || r.oylik_narx || r.monthlyPrice || 0);
        if (!nom) errors.push({ row: rowNum, message: "Kurs nomi bo'sh" });
        else if (Number.isNaN(narx) || narx < 0) errors.push({ row: rowNum, message: "Narx noto'g'ri" });
        else validRows.push({ nom, narx: Math.round(narx) });
      } else if (type === "students") {
        const ism = String(r.ism || r.fullName || "").trim();
        const telefon = normalizePhone(String(r.telefon || r.phone || ""));
        const otaOna = String(r["ota-ona"] || r.guardianName || "Ota-ona").trim();
        const otaOnaTel = normalizePhone(String(r["ota-ona telefoni"] || r.guardianPhone || ""));
        if (!ism) errors.push({ row: rowNum, message: "O'quvchi ismi bo'sh" });
        else if (!isValidUzPhone(telefon)) errors.push({ row: rowNum, message: `Telefon noto'g'ri: ${telefon}` });
        else validRows.push({ ism, telefon, otaOna, otaOnaTel: isValidUzPhone(otaOnaTel) ? otaOnaTel : "" });
      } else if (type === "groups") {
        const guruh = String(r.guruh || r.name || "").trim();
        const kurs = String(r.kurs || r.course || "").trim();
        const oqituvchi = String(r["o'qituvchi"] || r.oqituvchi || r.teacher || "").trim();
        const kunlar = parseDays(String(r.kunlar || r.days || ""));
        const boshlanish = String(r["boshlanish vaqti"] || r.startTime || "14:00").trim();
        const tugash = String(r["tugash vaqti"] || r.endTime || "15:30").trim();
        if (!guruh || !kurs || !oqituvchi || kunlar.length === 0) {
          errors.push({ row: rowNum, message: "Guruh, kurs, o'qituvchi yoki kunlar to'liq emas" });
        } else {
          validRows.push({ guruh, kurs, oqituvchi, kunlar, boshlanish, tugash });
        }
      } else if (type === "enrollments" || type === "balances" || type === "payments") {
        const telefon = normalizePhone(String(r["o'quvchi telefoni"] || r.telefon || r.phone || ""));
        const guruh = String(r.guruh || r.group || "").trim();
        if (!isValidUzPhone(telefon)) errors.push({ row: rowNum, message: `Telefon noto'g'ri: ${telefon}` });
        else if (!guruh) errors.push({ row: rowNum, message: "Guruh nomi bo'sh" });
        else validRows.push({ ...r, telefon, guruh });
      } else {
        throw new HttpError(400, `Noma'lum import turi: ${type}`);
      }
    }

    if (dryRun || errors.length > 0) {
      return res.json({
        dryRun: true,
        totalRows: rows.length,
        validCount: validRows.length,
        errorCount: errors.length,
        errors,
        preview: validRows.slice(0, 10),
      });
    }

    // Execute all writes in a single transaction
    const importedCount = await prisma.$transaction(async (tx) => {
      let count = 0;

      if (type === "teachers") {
        for (const r of validRows) {
          const phone = String(r.telefon);
          const login = `t_${phone.slice(-9)}`;
          const exists = await tx.user.findUnique({ where: { login } });
          if (!exists) {
            const passwordHash = await bcrypt.hash("123456", 10);
            await tx.user.create({
              data: {
                fullName: String(r.ism),
                phone,
                login,
                passwordHash,
                role: Role.TEACHER,
                salaryMethod: SalaryMethod.FIXED,
                salaryRate: Math.round(Number(r.stavka || 0)),
              },
            });
            count++;
          }
        }
      } else if (type === "courses") {
        for (const r of validRows) {
          await tx.course.upsert({
            where: { name: String(r.nom) },
            create: { name: String(r.nom), monthlyPrice: Number(r.narx) },
            update: { monthlyPrice: Number(r.narx) },
          });
          count++;
        }
      } else if (type === "students") {
        for (const r of validRows) {
          const phone = String(r.telefon);
          const exists = await tx.student.findFirst({ where: { phone } });
          if (!exists) {
            await tx.student.create({
              data: {
                fullName: String(r.ism),
                phone,
                guardians: r.otaOnaTel
                  ? {
                      create: {
                        fullName: String(r.otaOna),
                        phone: String(r.otaOnaTel),
                      },
                    }
                  : undefined,
              },
            });
            count++;
          }
        }
      } else if (type === "groups") {
        for (const r of validRows) {
          const course = await tx.course.findFirst({ where: { name: String(r.kurs) } });
          const teacher = await tx.user.findFirst({
            where: { fullName: { contains: String(r.oqituvchi), mode: "insensitive" }, role: Role.TEACHER },
          });
          if (!course || !teacher) {
            throw new HttpError(400, `Kurs (${r.kurs}) yoki o'qituvchi (${r.oqituvchi}) topilmadi`);
          }
          await tx.group.create({
            data: {
              name: String(r.guruh),
              courseId: course.id,
              teacherId: teacher.id,
              startDate: new Date(),
              scheduleSlots: {
                create: (r.kunlar as number[]).map((d) => ({
                  dayOfWeek: d,
                  startTime: String(r.boshlanish),
                  endTime: String(r.tugash),
                })),
              },
            },
          });
          count++;
        }
      } else if (type === "enrollments") {
        for (const r of validRows) {
          const student = await tx.student.findFirst({ where: { phone: String(r.telefon) } });
          const group = await tx.group.findFirst({ where: { name: String(r.guruh) } });
          if (!student || !group) {
            throw new HttpError(400, `O'quvchi (${r.telefon}) yoki guruh (${r.guruh}) topilmadi`);
          }
          const discount = Number(r.chegirma || 0);
          await tx.enrollment.create({
            data: {
              studentId: student.id,
              groupId: group.id,
              joinedAt: r["qo'shilgan sana"] ? new Date(String(r["qo'shilgan sana"])) : new Date(),
              discountType: discount > 0 ? (discount <= 100 ? DiscountType.PERCENT : DiscountType.AMOUNT) : DiscountType.NONE,
              discountValue: Math.round(discount),
            },
          });
          count++;
        }
      } else if (type === "balances") {
        for (const r of validRows) {
          const student = await tx.student.findFirst({ where: { phone: String(r.telefon) } });
          const group = await tx.group.findFirst({ where: { name: String(r.guruh) } });
          if (!student || !group) continue;
          const enr = await tx.enrollment.findFirst({
            where: { studentId: student.id, groupId: group.id, leftAt: null },
          });
          if (enr) {
            const val = Math.round(Number(r["qarz yoki oldindan to'lov"] || r.balance || 0));
            await tx.enrollment.update({
              where: { id: enr.id },
              data: { initialBalance: val },
            });
            count++;
          }
        }
      } else if (type === "payments") {
        const defaultAccount = await tx.account.findFirst();
        if (!defaultAccount) throw new HttpError(400, "Kassa hisobi topilmadi");
        for (const r of validRows) {
          const student = await tx.student.findFirst({ where: { phone: String(r.telefon) } });
          if (!student) continue;
          await tx.payment.create({
            data: {
              studentId: student.id,
              amount: Math.round(Number(r.summa || r.amount || 0)),
              method: PaymentMethod.CASH,
              accountId: defaultAccount.id,
              period: String(r["qaysi oy uchun"] || r.period || ""),
              isHistorical: true, // Tarix sifatida saqlanadi, qarzga qo'shilmaydi
              paidAt: r["to'lov sanasi"] ? new Date(String(r["to'lov sanasi"])) : new Date(),
              receivedById: req.user!.id,
            },
          });
          count++;
        }
      }

      return count;
    });

    await logAudit({
      userId: req.user!.id,
      action: "EXCEL_IMPORT",
      entity: type,
      newValue: { importedCount },
    });

    res.json({ dryRun: false, importedCount });
  } catch (err) {
    next(err);
  }
});
