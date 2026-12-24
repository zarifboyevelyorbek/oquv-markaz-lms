import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiFetch } from "../api/client";
import { useAuth } from "../context/AuthContext";

interface Student {
  id: number;
  fullName: string;
  phone: string;
  status: string;
  guardians: Array<{ fullName: string; phone: string; telegramChatId: string | null }>;
  enrollments: Array<{ group: { id: number; name: string } }>;
}

function TelegramBadge({ guardians }: { guardians: Student["guardians"] }) {
  if (!guardians || guardians.length === 0) {
    return <span className="text-xs text-ink-soft">—</span>;
  }
  const active = Boolean(guardians[0].telegramChatId);
  return active ? (
    <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-ok-wash)] px-2.5 py-0.5 text-xs font-semibold text-[var(--color-ok-ink)]">
      ● Active
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-miss-wash)] px-2.5 py-0.5 text-xs font-semibold text-[var(--color-miss-ink)]">
      ○ Azo bo'lmagan
    </span>
  );
}

export function StudentsPage() {
  const { user } = useAuth();
  const [students, setStudents] = useState<Student[]>([]);
  const [search, setSearch] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [guardianPhone, setGuardianPhone] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = () => {
    apiFetch<Student[]>(`/students?search=${encodeURIComponent(search)}`).then(setStudents);
  };

  useEffect(() => {
    load();
  }, []);

  const createStudent = async (force = false) => {
    setError("");
    setNotice("");
    try {
      const created = await apiFetch<{ fullName: string; telegramActive?: boolean }>("/students", {
        method: "POST",
        body: JSON.stringify({
          fullName,
          phone,
          guardianPhone: guardianPhone || undefined,
          force,
        }),
      });
      setNotice(
        created.telegramActive
          ? `${created.fullName} qo'shildi — ota-ona Telegram botda Active (xabar yuborildi).`
          : `${created.fullName} qo'shildi — ota-ona hali Telegram botga azo bo'lmagan.`
      );
      setFullName("");
      setPhone("");
      setGuardianPhone("");
      load();
    } catch (err: unknown) {
      const e = err as Error & { status?: number };
      if (e.status === 409) {
        if (window.confirm(`${e.message}. Baribir qo'shilsinmi?`)) {
          return createStudent(true);
        }
      } else {
        setError(e.message);
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createStudent(false);
  };

  return (
    <div className="space-y-5">
      <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight">O'quvchilar</h1>

      {user?.role !== "TEACHER" && (
        <form onSubmit={handleSubmit} className="glass-card p-4 space-y-3">
          {error && (
            <div className="p-2.5 rounded-xl bg-rose-500/10 text-rose-700 text-sm">{error}</div>
          )}
          {notice && (
            <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-800 text-sm">
              {notice}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input
              required
              placeholder="O'quvchi F.I.Sh."
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="glass-input text-sm"
            />
            <input
              required
              placeholder="O'quvchi telefoni (+998...)"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="glass-input text-sm"
            />
            <input
              placeholder="Ota-ona telefoni (+998...)"
              value={guardianPhone}
              onChange={(e) => setGuardianPhone(e.target.value)}
              className="glass-input text-sm"
            />
            <button className="btn btn-primary w-full">+ O'quvchi qo'shish</button>
          </div>
        </form>
      )}

      <div className="glass-card overflow-hidden">
        <div className="p-3 border-b border-[var(--color-line)] flex flex-wrap gap-2">
          <input
            placeholder="Ism yoki telefon bo'yicha qidirish..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="glass-input text-sm w-full sm:w-64"
          />
          <button onClick={load} className="btn btn-quiet h-10 text-sm">
            Qidirish
          </button>
        </div>

        {/* Mobile Card View (APK & Phone) */}
        <div className="divide-y divide-[var(--color-line)] md:hidden">
          {students.map((s) => (
            <div key={s.id} className="p-3.5 space-y-1.5">
              <div className="flex items-start justify-between gap-2">
                <Link
                  to={`/students/${s.id}`}
                  className="font-semibold text-[var(--color-accent)] hover:underline"
                >
                  {s.fullName}
                </Link>
                <TelegramBadge guardians={s.guardians} />
              </div>
              <div className="text-xs text-ink-soft">
                O'quvchi: {s.phone} · Ota-ona: {s.guardians[0]?.phone || "—"}
              </div>
              <div className="text-xs text-ink-soft">
                Guruhlar: {s.enrollments.map((e) => e.group.name).join(", ") || "—"}
              </div>
            </div>
          ))}
        </div>

        {/* Desktop Table View */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-white/40 text-ink-soft">
              <tr>
                <th className="p-3">F.I.Sh.</th>
                <th className="p-3">O'quvchi tel</th>
                <th className="p-3">Ota-ona tel</th>
                <th className="p-3">Telegram Bot</th>
                <th className="p-3">Guruhlar</th>
                <th className="p-3">Holat</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/50">
              {students.map((s) => (
                <tr key={s.id} className="hover:bg-white/45">
                  <td className="p-3 font-medium">
                    <Link
                      to={`/students/${s.id}`}
                      className="text-[var(--color-accent)] hover:underline"
                    >
                      {s.fullName}
                    </Link>
                  </td>
                  <td className="p-3">{s.phone}</td>
                  <td className="p-3">{s.guardians[0]?.phone || "—"}</td>
                  <td className="p-3">
                    <TelegramBadge guardians={s.guardians} />
                  </td>
                  <td className="p-3">
                    {s.enrollments.map((e) => e.group.name).join(", ") || "—"}
                  </td>
                  <td className="p-3">
                    <span className="px-2 py-0.5 rounded bg-white/70 text-xs">{s.status}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
