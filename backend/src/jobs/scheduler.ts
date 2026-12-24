import { generateInvoicesForPeriod   // Keep-alive ping if RENDER_EXTERNAL_URL is set
  const externalUrl = process.env.RENDER_EXTERNAL_URL;
  if (externalUrl) {
    setInterval(() => {
      fetch(`${externalUrl}/api/v1/health`).catch(() => {});
    }, 10 * 60 * 1000);
  }
} from "../modules/invoices/invoices.routes";
import { processNotificationQueue   // Keep-alive ping if RENDER_EXTERNAL_URL is set
  const externalUrl = process.env.RENDER_EXTERNAL_URL;
  if (externalUrl) {
    setInterval(() => {
      fetch(`${externalUrl}/api/v1/health`).catch(() => {});
    }, 10 * 60 * 1000);
  }
} from "../modules/notifications/notification.service";

export function startScheduler() {
  // Process pending notification queue every 30 seconds
  setInterval(() => {
    processNotificationQueue(20).catch((err) =>
      console.error("[Scheduler] Notification queue error:", err)
    );
    // Keep-alive ping if RENDER_EXTERNAL_URL is set
  const externalUrl = process.env.RENDER_EXTERNAL_URL;
  if (externalUrl) {
    setInterval(() => {
      fetch(`${externalUrl}/api/v1/health`).catch(() => {});
    }, 10 * 60 * 1000);
  }
}, 30_000);

  // Check daily at midnight-ish if monthly invoices need generation (1st of month)
  setInterval(() => {
    const now = new Date();
    if (now.getUTCDate() === 1) {
      const period = now.toISOString().slice(0, 7);
      generateInvoicesForPeriod(period).catch((err) =>
        console.error("[Scheduler] Invoice generation error:", err)
      );
      // Keep-alive ping if RENDER_EXTERNAL_URL is set
  const externalUrl = process.env.RENDER_EXTERNAL_URL;
  if (externalUrl) {
    setInterval(() => {
      fetch(`${externalUrl}/api/v1/health`).catch(() => {});
    }, 10 * 60 * 1000);
  }
}
    // Keep-alive ping if RENDER_EXTERNAL_URL is set
  const externalUrl = process.env.RENDER_EXTERNAL_URL;
  if (externalUrl) {
    setInterval(() => {
      fetch(`${externalUrl}/api/v1/health`).catch(() => {});
    }, 10 * 60 * 1000);
  }
}, 6 * 60 * 60 * 1000);
  // Keep-alive ping if RENDER_EXTERNAL_URL is set
  const externalUrl = process.env.RENDER_EXTERNAL_URL;
  if (externalUrl) {
    setInterval(() => {
      fetch(`${externalUrl}/api/v1/health`).catch(() => {});
    }, 10 * 60 * 1000);
  }
}
