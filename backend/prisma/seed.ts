import "dotenv/config";
import bcrypt from "bcryptjs";
import {
  AccountType,
  LeadStatus,
  Role,
  SalaryMethod,
  StudentStatus,
} from "../src/generated/prisma/client";
import { prisma } from "../src/lib/prisma";

async function main() {
  const passwordHash = await bcrypt.hash("123456", 10);

  // 1. Users (Director, Admin, Teachers)
  await prisma.user.upsert({
    where: { login: "director" },
    update: {},
    create: {
      fullName: "Azizbek Karimov (Direktor)",
      login: "director",
      phone: "+998901112233",
      passwordHash,
      role: Role.DIRECTOR,
    },
  });

  await prisma.user.upsert({
    where: { login: "admin" },
    update: {},
    create: {
      fullName: "Dilnoza Rahimova (Administrator)",
      login: "admin",
      phone: "+998902223344",
      passwordHash,
      role: Role.ADMIN,
    },
  });

  const teacher1 = await prisma.user.upsert({
    where: { login: "teacher1" },
    update: {},
    create: {
      fullName: "Sardor Alimov",
      login: "teacher1",
      phone: "+998903334455",
      passwordHash,
      role: Role.TEACHER,
      salaryMethod: SalaryMethod.PERCENT,
      salaryRate: 40,
    },
  });

  const teacher2 = await prisma.user.upsert({
    where: { login: "teacher2" },
    update: {},
    create: {
      fullName: "Malika Tursunova",
      login: "teacher2",
      phone: "+998904445566",
      passwordHash,
      role: Role.TEACHER,
      salaryMethod: SalaryMethod.FIXED,
      salaryRate: 4500000,
    },
  });

  // 2. Accounts & Expense Categories
  await prisma.account.upsert({
    where: { name: "Asosiy Kassa (Naqd)" },
    update: {},
    create: { name: "Asosiy Kassa (Naqd)", type: AccountType.CASH, initialBalance: 0 },
  });
  await prisma.account.upsert({
    where: { name: "Plastik Karta (Uzcard/Humo)" },
    update: {},
    create: { name: "Plastik Karta (Uzcard/Humo)", type: AccountType.CARD, initialBalance: 0 },
  });
  await prisma.account.upsert({
    where: { name: "Bank Hisob Raqami" },
    update: {},
    create: { name: "Bank Hisob Raqami", type: AccountType.BANK, initialBalance: 0 },
  });

  for (const cat of ["Ijara", "Oylik", "Kommunal", "Reklama", "Kanselyariya", "Boshqa"]) {
    await prisma.expenseCategory.upsert({
      where: { name: cat },
      update: {},
      create: { name: cat },
    });
  }

  // 3. Settings
  const defaultSettings: Record<string, string> = {
    center_name: "Bilim O'quv Markazi",
    payment_due_day: "10",
    msg_attendance_present: "{F.I.Sh.} {sana} kuni o'quv mashg'ulotlariga keldi.",
    msg_attendance_late: "{F.I.Sh.} {sana} kuni o'quv mashg'ulotlariga kechikib keldi.",
    msg_attendance_absent: "{F.I.Sh.} {sana} kuni o'quv mashg'ulotlariga kelmadi.",
    msg_attendance_excused: "{F.I.Sh.} {sana} kuni sababli mashg'ulotga qatnashmadi.",
  };
  for (const [key, value] of Object.entries(defaultSettings)) {
    await prisma.setting.upsert({
      where: { key },
      update: {},
      create: { key, value },
    });
  }

  // 4. Courses & Groups
  const eng = await prisma.course.upsert({
    where: { name: "Ingliz tili (General)" },
    update: {},
    create: { name: "Ingliz tili (General)", monthlyPrice: 500000, durationMonths: 6 },
  });
  const math = await prisma.course.upsert({
    where: { name: "Matematika (DTM)" },
    update: {},
    create: { name: "Matematika (DTM)", monthlyPrice: 600000, durationMonths: 9 },
  });

  const existingGroups = await prisma.group.count();
  if (existingGroups === 0) {
    const g1 = await prisma.group.create({
      data: {
        name: "ENG-101 (Ertalabki)",
        courseId: eng.id,
        teacherId: teacher1.id,
        startDate: new Date("2026-12-01"),
        maxStudents: 15,
        scheduleSlots: {
          create: [
            { dayOfWeek: 1, startTime: "09:00", endTime: "10:30" },
            { dayOfWeek: 3, startTime: "09:00", endTime: "10:30" },
            { dayOfWeek: 5, startTime: "09:00", endTime: "10:30" },
          ],
        },
      },
    });

    const g2 = await prisma.group.create({
      data: {
        name: "MATH-202 (Kechki)",
        courseId: math.id,
        teacherId: teacher2.id,
        startDate: new Date("2026-12-01"),
        maxStudents: 12,
        scheduleSlots: {
          create: [
            { dayOfWeek: 2, startTime: "14:00", endTime: "15:30" },
            { dayOfWeek: 4, startTime: "14:00", endTime: "15:30" },
            { dayOfWeek: 6, startTime: "14:00", endTime: "15:30" },
          ],
        },
      },
    });

    // 5. Sample Students & Enrollments
    const s1 = await prisma.student.create({
      data: {
        fullName: "Jasurbek Olimov",
        phone: "+998901234567",
        status: StudentStatus.ACTIVE,
        guardians: {
          create: { fullName: "Olimjon aka", phone: "+998901234500" },
        },
      },
    });
    const s2 = await prisma.student.create({
      data: {
        fullName: "Madina Rustamova",
        phone: "+998907654321",
        status: StudentStatus.ACTIVE,
        guardians: {
          create: { fullName: "Gulnora opa", phone: "+998907654300" },
        },
      },
    });

    await prisma.enrollment.create({
      data: { studentId: s1.id, groupId: g1.id, joinedAt: new Date("2026-12-01") },
    });
    await prisma.enrollment.create({
      data: { studentId: s2.id, groupId: g2.id, joinedAt: new Date("2026-12-01") },
    });

    // 6. Sample Lead
    await prisma.lead.create({
      data: {
        fullName: "Bobur Toshmatov",
        phone: "+998915556677",
        courseId: eng.id,
        source: "Instagram",
        status: LeadStatus.NEW,
      },
    });
  }

  console.log("Seed muvaffaqiyatli yakunlandi! Loginlar: director / admin / teacher1 (parol: 123456)");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
