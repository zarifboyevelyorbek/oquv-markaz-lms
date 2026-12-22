import bcrypt from "bcryptjs";
import { AccountType, Role } from "../generated/prisma/client";
import { prisma } from "./prisma";

export async function ensureBootstrap() {
  const userCount = await prisma.user.count();
  if (userCount === 0) {
    const passwordHash = await bcrypt.hash("123456", 10);
    await prisma.user.createMany({
      data: [
        {
          fullName: "Azizbek Karimov (Direktor)",
          login: "director",
          phone: "+998901112233",
          passwordHash,
          role: Role.DIRECTOR,
        },
        {
          fullName: "Dilnoza Rahimova (Administrator)",
          login: "admin",
          phone: "+998902223344",
          passwordHash,
          role: Role.ADMIN,
        },
        {
          fullName: "Sardor Alimov",
          login: "teacher1",
          phone: "+998903334455",
          passwordHash,
          role: Role.TEACHER,
        },
      ],
    });
    console.log("[Bootstrap] Boshlang'ich foydalanuvchilar yaratildi (parol: 123456).");
  }

  const accCount = await prisma.account.count();
  if (accCount === 0) {
    await prisma.account.createMany({
      data: [
        { name: "Asosiy Kassa (Naqd)", type: AccountType.CASH, initialBalance: 0 },
        { name: "Plastik Karta (Uzcard/Humo)", type: AccountType.CARD, initialBalance: 0 },
        { name: "Bank Hisob Raqami", type: AccountType.BANK, initialBalance: 0 },
      ],
    });
  }

  const catCount = await prisma.expenseCategory.count();
  if (catCount === 0) {
    await prisma.expenseCategory.createMany({
      data: ["Ijara", "Oylik", "Kommunal", "Reklama", "Kanselyariya", "Boshqa"].map((name) => ({
        name,
      })),
    });
  }
}
