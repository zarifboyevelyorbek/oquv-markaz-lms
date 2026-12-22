import "dotenv/config";

export const env = {
  DATABASE_URL: process.env.DATABASE_URL || "postgresql://postgres:oquv_markaz_secret@localhost:5432/oquv_markaz?schema=public",
  JWT_SECRET: process.env.JWT_SECRET || "oquv-markaz-super-secret-jwt-key-change-in-production",
  PORT: Number(process.env.PORT || 3000),
  TELEGRAM_BOT_TOKEN: process.env.TELEGRAM_BOT_TOKEN || "",
  SMS_PROVIDER: process.env.SMS_PROVIDER || "console",
  ESKIZ_EMAIL: process.env.ESKIZ_EMAIL || "",
  ESKIZ_PASSWORD: process.env.ESKIZ_PASSWORD || "",
  ESKIZ_FROM: process.env.ESKIZ_FROM || "4546",
};
