import {
  AttendanceStatus,
  NotificationChannel,
  NotificationStatus,
  NotificationType,
} from "../../generated/prisma/client";
import { env } from "../../env";
import { prisma } from "../../lib/prisma";

const DEFAULT_TEMPLATES: Record<AttendanceStatus, string> = {
  PRESENT: "{F.I.Sh.} {sana} kuni o'quv mashg'ulotlariga keldi.",
  LATE: "{F.I.Sh.} {sana} kuni o'quv mashg'ulotlariga kechikib keldi.",
  ABSENT: "{F.I.Sh.} {sana} kuni o'quv mashg'ulotlariga kelmadi.",
  EXCUSED: "{F.I.Sh.} {sana} kuni sababli mashg'ulotga qatnashmadi.",
};

const TEMPLATE_KEYS: Record<AttendanceStatus, string> = {
  PRESENT: "msg_attendance_present",
  LATE: "msg_attendance_late",
  ABSENT: "msg_attendance_absent",
  EXCUSED: "msg_attendance_excused",
};

export async function getAttendanceTemplate(status: AttendanceStatus): Promise<string> {
  const setting = await prisma.setting.findUnique({
    where: { key: TEMPLATE_KEYS[status] },
  });
  return setting?.value || DEFAULT_TEMPLATES[status];
}

export function formatTemplate(
  template: string,
  vars: { fullName: string; date: string; groupName: string; time: string }
): string {
  return template
    .replace(/\{F\.I\.Sh\.?\}/gi, vars.fullName)
    .replace(/\{fullName\}/gi, vars.fullName)
    .replace(/\{sana\}/gi, vars.date)
    .replace(/\{date\}/gi, vars.date)
    .replace(/\{guruh\}/gi, vars.groupName)
    .replace(/\{groupName\}/gi, vars.groupName)
    .replace(/\{vaqt\}/gi, vars.time)
    .replace(/\{time\}/gi, vars.time);
}

export async function queueNotification(params: {
  recipientName: string;
  recipientPhone: string;
  telegramChatId?: string | null;
  type: NotificationType;
  text: string;
}) {
  const channel = params.telegramChatId
    ? NotificationChannel.TELEGRAM
    : NotificationChannel.SMS;

  return prisma.notification.create({
    data: {
      recipientName: params.recipientName,
      recipientPhone: params.recipientPhone,
      telegramChatId: params.telegramChatId ?? null,
      channel,
      type: params.type,
      text: params.text,
      status: NotificationStatus.PENDING,
    },
  });
}

let eskizToken: string | null = null;

async function sendSmsViaEskiz(phone: string, text: string): Promise<void> {
  if (env.SMS_PROVIDER !== "eskiz" || !env.ESKIZ_EMAIL || !env.ESKIZ_PASSWORD) {
    console.log(`[SMS-CONSOLE] To: ${phone} | Text: ${text}`);
    return;
  }

  if (!eskizToken) {
    const authRes = await fetch("https://notify.eskiz.uz/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: env.ESKIZ_EMAIL, password: env.ESKIZ_PASSWORD }),
    });
    if (!authRes.ok) throw new Error("Eskiz login xatosi");
    const authData = (await authRes.json()) as { data?: { token?: string } };
    eskizToken = authData.data?.token || null;
  }

  const cleanPhone = phone.replace(/\D/g, "");
  const sendRes = await fetch("https://notify.eskiz.uz/api/message/sms/send", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${eskizToken}`,
    },
    body: JSON.stringify({
      mobile_phone: cleanPhone,
      message: text,
      from: env.ESKIZ_FROM,
    }),
  });

  if (sendRes.status === 401) {
    eskizToken = null;
    const authRes = await fetch("https://notify.eskiz.uz/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: env.ESKIZ_EMAIL, password: env.ESKIZ_PASSWORD }),
    });
    if (!authRes.ok) throw new Error("Eskiz qayta login xatosi");
    const authData = (await authRes.json()) as { data?: { token?: string } };
    eskizToken = authData.data?.token || null;
    const retryRes = await fetch("https://notify.eskiz.uz/api/message/sms/send", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${eskizToken}`,
      },
      body: JSON.stringify({
        mobile_phone: cleanPhone,
        message: text,
        from: env.ESKIZ_FROM,
      }),
    });
    if (!retryRes.ok) {
      throw new Error(`Eskiz xatosi: ${await retryRes.text()}`);
    }
    return;
  }
  if (!sendRes.ok) {
    const errText = await sendRes.text();
    throw new Error(`Eskiz xatosi: ${errText}`);
  }
}

async function sendTelegramMessage(chatId: string, text: string): Promise<void> {
  if (!env.TELEGRAM_BOT_TOKEN) {
    throw new Error("TELEGRAM_BOT_TOKEN kiritilmagan");
  }
  const res = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text }),
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Telegram xatosi: ${err}`);
  }
}

export async function processNotificationQueue(limit = 20): Promise<number> {
  const pending = await prisma.notification.findMany({
    where: { status: NotificationStatus.PENDING },
    orderBy: { createdAt: "asc" },
    take: limit,
  });

  let sentCount = 0;
  for (const item of pending) {
    try {
      if (item.channel === NotificationChannel.TELEGRAM && item.telegramChatId) {
        await sendTelegramMessage(item.telegramChatId, item.text);
      } else {
        await sendSmsViaEskiz(item.recipientPhone, item.text);
      }
      await prisma.notification.update({
        where: { id: item.id },
        data: {
          status: NotificationStatus.SENT,
          sentAt: new Date(),
          attempts: item.attempts + 1,
          error: null,
        },
      });
      sentCount++;
    } catch (err) {
      await prisma.notification.update({
        where: { id: item.id },
        data: {
          status: NotificationStatus.FAILED,
          attempts: item.attempts + 1,
          error: err instanceof Error ? err.message : String(err),
        },
      });
    }
  }
  return sentCount;
}
