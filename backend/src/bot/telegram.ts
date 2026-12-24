import { Bot, Keyboard } from "grammy";
import { env } from "../env";
import { normalizePhone } from "../lib/phone";
import { prisma } from "../lib/prisma";

export async function sendTelegramText(chatId: string, text: string): Promise<boolean> {
  if (!env.TELEGRAM_BOT_TOKEN || !chatId) return false;
  try {
    const res = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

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
      "Assalomu alaykum! EduCore axborot botiga xush kelibsiz.\nFarzandingiz davomati va to'lovlari haqida xabar olish uchun telefon raqamingizni yuboring:",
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

    const childrenList = guardians
      .map((g) => `• ${g.student.fullName} — ro'yxatdan o'tdi`)
      .join("\n");
    await ctx.reply(
      `✅ Raqamingiz muvaffaqiyatli bog'landi!\n\n${childrenList}\n\nEndi davomat va to'lov xabarlari shu yerga keladi.`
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
