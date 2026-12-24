import { useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import { Role, useAuth } from "../context/AuthContext";
import AppDownloadsCard from "./AppDownloadsCard";

interface NavItem {
  to: string;
  label: string;
  shortLabel?: string;
  icon: string;
  roles: Role[];
  mobile?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { to: "/", label: "Bosh sahifa", shortLabel: "Asosiy", icon: "🏠", roles: ["DIRECTOR", "ADMIN", "TEACHER"], mobile: true },
  { to: "/attendance", label: "Davomat", shortLabel: "Davomat", icon: "✅", roles: ["DIRECTOR", "ADMIN", "TEACHER"], mobile: true },
  { to: "/schedule", label: "Jadval", shortLabel: "Jadval", icon: "📅", roles: ["DIRECTOR", "ADMIN", "TEACHER"], mobile: true },
  { to: "/groups", label: "Guruhlar", icon: "📚", roles: ["DIRECTOR", "ADMIN", "TEACHER"] },
  { to: "/students", label: "O'quvchilar", shortLabel: "O'quvchi", icon: "🎓", roles: ["DIRECTOR", "ADMIN", "TEACHER"], mobile: true },
  { to: "/leads", label: "Lidlar", icon: "🧲", roles: ["DIRECTOR", "ADMIN"] },
  { to: "/payments", label: "To'lovlar", icon: "💳", roles: ["DIRECTOR", "ADMIN"] },
  { to: "/debtors", label: "Qarzdorlar", icon: "⚠️", roles: ["DIRECTOR", "ADMIN"] },
  { to: "/finance", label: "Moliya", icon: "💰", roles: ["DIRECTOR"] },
  { to: "/salaries", label: "Oylik", icon: "🧾", roles: ["DIRECTOR", "TEACHER"] },
  { to: "/notifications", label: "Xabarlar", icon: "💬", roles: ["DIRECTOR", "ADMIN"] },
  { to: "/reports", label: "Hisobot", icon: "📊", roles: ["DIRECTOR", "ADMIN"] },
  { to: "/users", label: "Xodimlar", icon: "👥", roles: ["DIRECTOR"] },
  { to: "/settings", label: "Sozlamalar", icon: "⚙️", roles: ["DIRECTOR"] },
];

const ROLE_UZ: Record<Role, string> = {
  DIRECTOR: "Direktor",
  ADMIN: "Administrator",
  TEACHER: "O'qituvchi",
};

export function Layout() {
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  if (!user) return null;

  const visibleItems = NAV_ITEMS.filter((item) => item.roles.includes(user.role));
  const mobileQuickItems = visibleItems.filter((item) => item.mobile).slice(0, 4);

  return (
    <div className="min-h-screen flex flex-col md:flex-row">
      {/* Mobile Header (non-sticky so content never hides behind it, with Android status bar safe-area) */}
      <header className="no-print px-3 pt-[calc(0.75rem+env(safe-area-inset-top))] md:hidden">
        <div className="glass flex items-center justify-between px-3 py-2">
          <div className="flex items-center gap-2.5 pl-1 min-w-0">
            <span className="flex size-8 flex-shrink-0 items-center justify-center rounded-xl bg-[var(--color-accent)] font-display text-base font-bold text-white shadow-sm">
              E
            </span>
            <div className="min-w-0">
              <div className="font-display text-base font-bold tracking-tight text-ink truncate">
                EduCore
              </div>
              <div className="text-[11px] text-[var(--color-accent)] font-medium truncate">
                {ROLE_UZ[user.role]}
              </div>
            </div>
          </div>
          <button onClick={logout} className="btn btn-quiet h-9 px-3 text-xs">
            Chiqish
          </button>
        </div>
      </header>

      {/* Mobile Bottom Sheet Drawer ("Barchasi") */}
      {mobileOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex items-end bg-slate-900/35 backdrop-blur-xs md:hidden"
          onClick={() => setMobileOpen(false)}
        >
          <div
            className="glass-strong sheet-in w-full rounded-t-3xl p-4 pb-8 max-h-[82vh] overflow-y-auto space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-1">
              <div>
                <div className="font-display text-base font-bold text-ink">{user.fullName}</div>
                <div className="text-xs text-[var(--color-accent)] font-medium">
                  {ROLE_UZ[user.role]}
                </div>
              </div>
              <button
                onClick={() => setMobileOpen(false)}
                className="btn btn-quiet h-9 px-3 text-xs"
              >
                Yopish
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {visibleItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === "/"}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 rounded-xl px-3.5 py-3 text-sm font-medium transition ${
                      isActive
                        ? "bg-[var(--color-accent)] text-white shadow-sm"
                        : "bg-white/65 text-ink hover:bg-white"
                    }`
                  }
                >
                  <span className="text-base leading-none">{item.icon}</span>
                  <span className="truncate">{item.label}</span>
                </NavLink>
              ))}
            </div>

            <button onClick={logout} className="btn btn-quiet w-full">
              Tizimdan chiqish
            </button>
          </div>
        </div>
      )}

      {/* Desktop Glass Sidebar */}
      <aside className="no-print hidden md:flex md:sticky md:top-3 md:h-[calc(100vh-1.5rem)] w-64 m-3 mr-0 glass flex-shrink-0 flex-col">
        <div className="p-4 border-b border-[var(--color-line)] flex items-center gap-2.5">
          <span className="flex size-9 items-center justify-center rounded-xl bg-[var(--color-accent)] font-display text-lg font-bold text-white shadow-sm">
            E
          </span>
          <div>
            <div className="font-display text-base font-bold tracking-tight text-ink leading-tight">
              EduCore
            </div>
            <div className="text-xs text-ink-soft">Ta'lim boshqaruv tizimi</div>
          </div>
        </div>

        <nav className="flex-1 p-2.5 space-y-1 overflow-y-auto scroll-soft">
          {visibleItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === "/"}
              className={({ isActive }) =>
                `flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-white/85 text-ink shadow-sm font-semibold"
                    : "text-ink-soft hover:bg-white/45 hover:text-ink"
                }`
              }
            >
              <span className="text-sm leading-none">{item.icon}</span>
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="p-3 border-t border-[var(--color-line)]">
          <div className="px-2.5 py-2 rounded-xl bg-white/45 mb-2">
            <div className="text-sm font-semibold text-ink truncate">{user.fullName}</div>
            <div className="text-xs text-[var(--color-accent)] font-medium">
              {ROLE_UZ[user.role]}
            </div>
          </div>
          <button onClick={logout} className="btn btn-quiet w-full h-9 text-sm">
            Chiqish
          </button>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 p-3 sm:p-4 md:p-5 overflow-x-hidden max-w-6xl w-full mx-auto">
        <AppDownloadsCard headerBar />
        <Outlet />
      </main>

      {/* Telefon uchun pastdagi suzuvchi oyna panel */}
      <nav className="no-print glass-strong fixed inset-x-3 bottom-2.5 z-40 grid grid-cols-5 gap-1 rounded-2xl p-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom))] md:hidden">
        {mobileQuickItems.map((l) => (
          <NavLink
            key={l.to}
            to={l.to}
            end={l.to === "/"}
            className={({ isActive }) =>
              `flex min-h-[3.125rem] flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] leading-tight transition-transform active:scale-95 ${
                isActive
                  ? "bg-white/90 font-semibold text-[var(--color-accent)] shadow-sm"
                  : "font-medium text-ink-soft"
              }`
            }
          >
            <span className="text-base leading-none">{l.icon}</span>
            <span className="truncate max-w-full px-0.5">{l.shortLabel || l.label}</span>
          </NavLink>
        ))}
        <button
          onClick={() => setMobileOpen(true)}
          className="flex min-h-[3.125rem] flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] leading-tight font-medium text-ink-soft active:scale-95"
        >
          <span className="text-base leading-none">☰</span>
          <span>Menyu</span>
        </button>
      </nav>
    </div>
  );
}
