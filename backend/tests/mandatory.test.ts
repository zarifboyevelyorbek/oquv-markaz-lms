import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { createApp } from "../src/app";
import { env } from "../src/env";
import { Role } from "../src/generated/prisma/client";
import { prisma } from "../src/lib/prisma";
import { generateInvoicesForPeriod } from "../src/modules/invoices/invoices.routes";
import { calculateStudentBalance } from "../src/modules/students/students.routes";

const app = createApp();
let server: ReturnType<typeof app.listen>;
let baseUrl = "";

let directorToken = "";
let teacherToken = "";
let teacher1Id = 0;
let teacher2Id = 0;
let courseId = 0;
let group1Id = 0;
let group2Id = 0;
let accountId = 0;

async function api(path: string, token: string, opts: RequestInit = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    ...opts,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...(opts.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

describe("Majburiy testlar (README 14-bo'lim)", () => {
  before(async () => {
    await new Promise<void>((resolve) => {
      server = app.listen(0, () => {
        const addr = server.address() as { port: number };
        baseUrl = `http://127.0.0.1:${addr.port}/api/v1`;
        resolve();
      });
    });

    const hash = await bcrypt.hash("test123", 10);
    const dir = await prisma.user.upsert({
      where: { login: "test_director" },
      update: {},
      create: { fullName: "Test Director", login: "test_director", passwordHash: hash, role: Role.DIRECTOR },
    });
    const t1 = await prisma.user.upsert({
      where: { login: "test_teacher1" },
      update: {},
      create: { fullName: "Test Teacher 1", login: "test_teacher1", passwordHash: hash, role: Role.TEACHER },
    });
    const t2 = await prisma.user.upsert({
      where: { login: "test_teacher2" },
      update: {},
      create: { fullName: "Test Teacher 2", login: "test_teacher2", passwordHash: hash, role: Role.TEACHER },
    });
    teacher1Id = t1.id;
    teacher2Id = t2.id;

    directorToken = jwt.sign({ userId: dir.id, role: dir.role }, env.JWT_SECRET);
    teacherToken = jwt.sign({ userId: t1.id, role: t1.role }, env.JWT_SECRET);

    const acc = await prisma.account.upsert({
      where: { name: "Test Kassa" },
      update: {},
      create: { name: "Test Kassa", type: "CASH" },
    });
    accountId = acc.id;

    const course = await prisma.course.upsert({
      where: { name: "Test Ingliz Tili" },
      update: { monthlyPrice: 600000 },
      create: { name: "Test Ingliz Tili", monthlyPrice: 600000 },
    });
    courseId = course.id;

    const g1 = await prisma.group.create({
      data: {
        name: "TEST-G1",
        courseId,
        teacherId: teacher1Id,
        startDate: new Date("2026-12-01"),
        scheduleSlots: {
          create: [
            { dayOfWeek: 1, startTime: "10:00", endTime: "11:30" },
            { dayOfWeek: 3, startTime: "10:00", endTime: "11:30" },
            { dayOfWeek: 5, startTime: "10:00", endTime: "11:30" },
          ],
        },
      },
    });
    group1Id = g1.id;

    const g2 = await prisma.group.create({
      data: {
        name: "TEST-G2",
        courseId,
        teacherId: teacher2Id,
        startDate: new Date("2026-12-01"),
        scheduleSlots: {
          create: [{ dayOfWeek: 2, startTime: "14:00", endTime: "15:30" }],
        },
      },
    });
    group2Id = g2.id;
  });

  after(async () => {
    server.close();
    await prisma.$disconnect();
  });

  it("1. Oy o'rtasida qo'shilgan o'quvchining hisobi pro-rata hisoblanadi", async () => {
    const s = await prisma.student.create({
      data: { fullName: "Mid Month Student", phone: "+998909990001" },
    });
    const enr = await prisma.enrollment.create({
      data: { studentId: s.id, groupId: group1Id, joinedAt: new Date("2026-12-16") },
    });
    await generateInvoicesForPeriod("2026-12");
    const inv = await prisma.invoice.findUnique({
      where: { enrollmentId_period: { enrollmentId: enr.id, period: "2026-12" } },
    });
    assert.ok(inv);
    assert.ok(inv.amount > 0 && inv.amount < 600000, `Expected pro-rated < 600000, got ${inv.amount}`);
  });

  it("2. Chegirmali, qisman va oldindan to'lov to'g'ri hisoblanadi", async () => {
    const s = await prisma.student.create({
      data: { fullName: "Discount Student", phone: "+998909990002" },
    });
    const enr = await prisma.enrollment.create({
      data: {
        studentId: s.id,
        groupId: group1Id,
        joinedAt: new Date("2026-12-01"),
        discountType: "PERCENT",
        discountValue: 50,
      },
    });
    await generateInvoicesForPeriod("2026-12");
    const inv = await prisma.invoice.findUnique({
      where: { enrollmentId_period: { enrollmentId: enr.id, period: "2026-12" } },
    });
    assert.equal(inv?.amount, 300000);

    // Partial payment: 100,000
    await api("/payments", directorToken, {
      method: "POST",
      body: JSON.stringify({ studentId: s.id, amount: 100000, method: "CASH", accountId }),
    });
    let bal = await calculateStudentBalance(s.id);
    assert.equal(bal.debt, 200000);

    // Prepayment: 300,000 -> -100,000
    await api("/payments", directorToken, {
      method: "POST",
      body: JSON.stringify({ studentId: s.id, amount: 300000, method: "CASH", accountId }),
    });
    bal = await calculateStudentBalance(s.id);
    assert.equal(bal.debt, -100000);
  });

  it("3. Bekor qilingan to'lovdan keyin qarz qayta tiklanadi", async () => {
    const s = await prisma.student.create({
      data: { fullName: "Void Payment Student", phone: "+998909990003" },
    });
    await prisma.enrollment.create({
      data: { studentId: s.id, groupId: group1Id, joinedAt: new Date("2026-12-01") },
    });
    await generateInvoicesForPeriod("2026-12");

    const payRes = await api("/payments", directorToken, {
      method: "POST",
      body: JSON.stringify({ studentId: s.id, amount: 600000, method: "CASH", accountId }),
    });
    assert.equal((await calculateStudentBalance(s.id)).debt, 0);

    await api(`/payments/${payRes.data.id}/void`, directorToken, {
      method: "POST",
      body: JSON.stringify({ reason: "Xato kiritildi" }),
    });
    assert.equal((await calculateStudentBalance(s.id)).debt, 600000);
  });

  it("4. Yo'qlama qayta saqlanganda ota-onaga takror xabar ketmaydi", async () => {
    const s = await prisma.student.create({
      data: {
        fullName: "Notify Once Student",
        phone: "+998909990004",
        guardians: { create: { fullName: "Ota", phone: "+998909990044" } },
      },
    });
    await prisma.enrollment.create({
      data: { studentId: s.id, groupId: group1Id, joinedAt: new Date("2026-12-01") },
    });
    const lesson = await prisma.lesson.create({
      data: { groupId: group1Id, date: new Date("2026-12-22"), startTime: "10:00", endTime: "11:30" },
    });

    const first = await api(`/lessons/${lesson.id}/attendance`, directorToken, {
      method: "PUT",
      body: JSON.stringify({ records: [{ studentId: s.id, status: "PRESENT" }] }),
    });
    assert.equal(first.data.queuedNotifications, 1);

    const second = await api(`/lessons/${lesson.id}/attendance`, directorToken, {
      method: "PUT",
      body: JSON.stringify({ records: [{ studentId: s.id, status: "PRESENT" }] }),
    });
    assert.equal(second.data.queuedNotifications, 0);
  });

  it("5. Bir oy uchun hisob ikki marta yaratilmasligi", async () => {
    const res1 = await generateInvoicesForPeriod("2026-12");
    const res2 = await generateInvoicesForPeriod("2026-12");
    assert.equal(res2.createdCount, 0);
    assert.ok(res1.createdCount >= 0);
  });

  it("6. O'qituvchi guruhlari vaqtining to'qnashuvi rad etiladi", async () => {
    const res = await api("/groups", directorToken, {
      method: "POST",
      body: JSON.stringify({
        name: "CONFLICT-G",
        courseId,
        teacherId: teacher1Id,
        startDate: "2026-12-01",
        scheduleSlots: [{ dayOfWeek: 1, startTime: "10:30", endTime: "12:00" }],
      }),
    });
    assert.equal(res.status, 409);
  });

  it("7. O'qituvchi boshqa guruhni ko'ra olmaydi", async () => {
    const res = await api(`/groups/${group2Id}`, teacherToken);
    assert.equal(res.status, 403);
  });

  it("8. O'qituvchi dars vaqtidan tashqarida yo'qlama qila olmaydi", async () => {
    const lesson = await prisma.lesson.create({
      data: {
        groupId: group1Id,
        date: new Date("2020-01-01"),
        startTime: "10:00",
        endTime: "11:30",
      },
    });
    const res = await api(`/lessons/${lesson.id}/attendance`, teacherToken, {
      method: "PUT",
      body: JSON.stringify({ records: [] }),
    });
    assert.equal(res.status, 403);
    assert.match(String(res.data.error), /dars vaqti emas/i);
  });
});
