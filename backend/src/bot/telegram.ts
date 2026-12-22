import { Bot, Keyboard } from "grammy";
import { env } from "../env";
import { normalizePhone } from "../lib/phone";
import { prisma } from "../lib/prisma";

export function startTelegramBot() {
  if (!env.TELEGRAM_BOT_TOKEN) {
    console.log("[Telegram] TELEGRAM_BOT_TOKEN bo'sh — bot ishga tushirilmadi.");
    return null;
  }

  const bot = new Bot(env.TELEGRAM_BOT_TOKEN);

  bot.command("start", async (ctx) => {
    const kb = new Keyboard()
      .requestContact("📱 Raqamni yuborish")
      .resized()
      .oneTime();
    await ctx.reply(
      "Assalomu alaykum! O'quv markaz axborot botiga xush kelibsiz.\nFarzandingiz davomati va to'lovlari haqida xabar olish uchun telefon raqamingizni yuboring:",
      { reply_markup: kb }
    );
  });

  bot.on("message:contact", async (ctx) => {
    const contact = ctx.message.contact;
    if (!contact?.phone_number) return;

    const phone = normalizePhone(contact.phone_number);
    const chatId = String(ctx.chat.id);

    const guardians = await prisma.guardian.findMany({
      where: { phone },
      include: { student: true },
    });

    if (guardians.length === 0) {
      await ctx.reply(
        `Kechirasiz, ${phone} raqami bazada ota-ona sifatida topilmadi. Markaz administratoriga murojaat qiling.`
      );
      return;
    }

    await prisma.guardian.updateMany({
      where: { phone },
      data: { telegramChatId: chatId },
    });

    const childrenList = guardians.map((g) => `• ${g.student.fullName}`).join("\n");
    await ctx.reply(
      `✅ Raqamingiz muvaffaqiyatli bog'landi!\nFarzandlaringiz:\n${childrenList}\n\nEndi davomat va to'lov xabarlari shu yerga keladi.`
    );
  });

  bot.catch((err) => {
    console.error("[Telegram] Bot error:", err);
  });

  bot.start().catch((err) => {
    console.error("[Telegram] Botni ishga tushirishda xatolik (token yoki tarmoqni tekshiring):", err);
  });
  console.log("[Telegram] Bot ishga tushdi.");
  return bot;
}
