import { useState } from "react";

const RELEASE_BASE =
  import.meta.env.VITE_RELEASES_BASE ||
  "https://github.com/zarifboyevelyorbek/oquv-markaz-lms/releases/latest/download";

export const APP_DOWNLOADS = [
  {
    id: "windows",
    title: "Windows",
    subtitle: "Windows 10 / 11 (.exe)",
    href: `${RELEASE_BASE}/Oquv-Markaz-Setup.exe`,
    badge: "PC",
  },
  {
    id: "macos",
    title: "macOS",
    subtitle: "Mac uchun (.dmg)",
    href: `${RELEASE_BASE}/Oquv-Markaz.dmg`,
    badge: "Mac",
  },
  {
    id: "android",
    title: "Android",
    subtitle: "Telefon uchun (.apk)",
    href: `${RELEASE_BASE}/oquv-markaz.apk`,
    badge: "APK",
  },
] as const;

function detectPlatform(): "windows" | "macos" | "android" | "ios" | null {
  if (typeof navigator === "undefined") return null;
  const ua = navigator.userAgent.toLowerCase();
  if (/iphone|ipad|ipod/.test(ua)) return "ios";
  if (ua.includes("android")) return "android";
  if (ua.includes("mac os") || ua.includes("macintosh")) return "macos";
  if (ua.includes("windows")) return "windows";
  return null;
}

function isRunningInNativeApp(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  const isStandalone =
    window.matchMedia?.("(display-mode: standalone)")?.matches ||
    Boolean((navigator as unknown as { standalone?: boolean }).standalone);
  return (
    isStandalone ||
    ua.includes("Electron") ||
    Boolean((window as unknown as { Capacitor?: unknown }).Capacitor)
  );
}

export default function AppDownloadsCard({
  compact = false,
  headerBar = false,
}: {
  compact?: boolean;
  headerBar?: boolean;
}) {
  const platform = detectPlatform();
  const inApp = isRunningInNativeApp();
  const [iosModalOpen, setIosModalOpen] = useState(false);

  if (inApp) {
    return null;
  }

  const iosModal = iosModalOpen && (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4"
      onClick={() => setIosModalOpen(false)}
    >
      <div
        className="glass-strong sheet-in w-full max-w-sm rounded-2xl p-5 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 className="font-display text-lg font-bold text-ink">
            iPhone / iPad ga o'rnatish
          </h3>
          <button
            onClick={() => setIosModalOpen(false)}
            className="btn btn-quiet h-8 px-2.5 text-xs"
          >
            ✕
          </button>
        </div>

        <ol className="space-y-2.5 text-sm text-ink">
          <li className="p-2.5 rounded-xl bg-white/60 border border-white/80">
            <b>1.</b> Saytni <b>Safari</b> brauzerida oching.
          </li>
          <li className="p-2.5 rounded-xl bg-white/60 border border-white/80">
            <b>2.</b> Pastdagi <b>Ulashish (↑)</b> tugmasini bosing.
          </li>
          <li className="p-2.5 rounded-xl bg-white/60 border border-white/80">
            <b>3.</b> <b>"Bosh ekranga qo'shish"</b> (<i>Add to Home Screen</i>) ni tanlang va <b>Qo'shish</b> ni bosing.
          </li>
        </ol>

        <button
          onClick={() => setIosModalOpen(false)}
          className="btn btn-primary w-full"
        >
          Tushunarli
        </button>
      </div>
    </div>
  );

  if (headerBar) {
    return (
      <>
        <div className="no-print glass flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 mb-4">
          <span className="text-xs font-semibold text-ink-soft">
            📥 Ilovani yuklab olish:
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            {APP_DOWNLOADS.map((item) => {
              const isCurrent = platform === item.id;
              return (
                <a
                  key={item.id}
                  href={item.href}
                  target="_blank"
                  rel="noreferrer"
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition hover:bg-white/80 ${
                    isCurrent
                      ? "border-[var(--color-accent)]/50 bg-[var(--color-accent)]/10 text-[var(--color-accent)] font-semibold"
                      : "border-[var(--color-line)] bg-white/50 text-ink"
                  }`}
                >
                  <span>{item.title}</span>
                  <span className="rounded bg-[var(--color-accent)]/15 px-1.5 py-0.2 text-[10px] font-bold text-[var(--color-accent)]">
                    {item.badge}
                  </span>
                </a>
              );
            })}
            <button
              type="button"
              onClick={() => setIosModalOpen(true)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition hover:bg-white/80 ${
                platform === "ios"
                  ? "border-[var(--color-accent)]/50 bg-[var(--color-accent)]/10 text-[var(--color-accent)] font-semibold"
                  : "border-[var(--color-line)] bg-white/50 text-ink"
              }`}
            >
              <span>iPhone / iPad</span>
              <span className="rounded bg-[var(--color-accent)]/15 px-1.5 py-0.2 text-[10px] font-bold text-[var(--color-accent)]">
                iOS
              </span>
            </button>
          </div>
        </div>
        {iosModal}
      </>
    );
  }

  return (
    <>
      <div className={compact ? "glass p-4 space-y-3" : "glass rounded-2xl px-4 py-3.5 sm:px-5 sm:py-4 space-y-3"}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-sm sm:text-base font-bold tracking-tight text-ink">
              📥 Ilovalarni yuklab olish
            </h3>
            {!compact && (
              <p className="text-xs text-ink-soft">
                Windows, macOS, Android va iPhone (iOS) uchun
              </p>
            )}
          </div>
          <a
            href={RELEASE_BASE.replace(/\/download$/, "")}
            target="_blank"
            rel="noreferrer"
            className="text-xs font-semibold text-[var(--color-accent)] hover:underline"
          >
            Barcha versiyalar →
          </a>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {APP_DOWNLOADS.map((item) => {
            const isCurrent = platform === item.id;
            return (
              <a
                key={item.id}
                href={item.href}
                target="_blank"
                rel="noreferrer"
                className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 transition hover:bg-white/75 ${
                  isCurrent
                    ? "border-[var(--color-accent)]/50 bg-[var(--color-accent)]/10"
                    : "border-[var(--color-line)] bg-white/45"
                }`}
              >
                <div>
                  <div className="text-sm font-semibold text-ink">
                    {item.title}
                    {isCurrent && (
                      <span className="ml-1.5 text-[11px] font-medium text-[var(--color-accent)]">
                        • Tavsiya
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-ink-soft">{item.subtitle}</div>
                </div>
                <span className="rounded-md bg-[var(--color-accent)]/15 px-2 py-0.5 text-[11px] font-bold text-[var(--color-accent)]">
                  {item.badge}
                </span>
              </a>
            );
          })}

          <button
            type="button"
            onClick={() => setIosModalOpen(true)}
            className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-left transition hover:bg-white/75 ${
              platform === "ios"
                ? "border-[var(--color-accent)]/50 bg-[var(--color-accent)]/10"
                : "border-[var(--color-line)] bg-white/45"
            }`}
          >
            <div>
              <div className="text-sm font-semibold text-ink">
                iPhone / iPad
                {platform === "ios" && (
                  <span className="ml-1.5 text-[11px] font-medium text-[var(--color-accent)]">
                    • Tavsiya
                  </span>
                )}
              </div>
              <div className="text-[11px] text-ink-soft">Safari → Ekranga qo'shish</div>
            </div>
            <span className="rounded-md bg-[var(--color-accent)]/15 px-2 py-0.5 text-[11px] font-bold text-[var(--color-accent)]">
              iOS
            </span>
          </button>
        </div>
      </div>
      {iosModal}
    </>
  );
}
