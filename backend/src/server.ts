import { createApp } from "./app";
import { startTelegramBot } from "./bot/telegram";
import { env } from "./env";
import { startScheduler } from "./jobs/scheduler";
import { ensureBootstrap } from "./lib/bootstrap";

const app = createApp();

app.listen(env.PORT, async () => {
  console.log(`Server http://localhost:${env.PORT} da ishlamoqda`);
  await ensureBootstrap().catch((err) => console.error("[Bootstrap] Error:", err));
  startTelegramBot();
  startScheduler();
});
