import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { apiFetch, formatMoney } from "../api/client";
import { useAuth } from "../context/AuthContext";

interface StudentProfile {
  id: number;
  fullName: string;
  phone: string;
  status: string;
  guardians: Array<{ fullName: string; phone: string; telegramChatId: string | null }>;
  enrollments: Array<{
    id: number;
    joinedAt: string;
    leftAt: string | null;
    group: { id: number; name: string; course: { name: string } };
  }>;
  attendances: Array<{
    id: number;
    status: string;
    lesson: { date: string; group: { name: string } };
  }>;
  grades: Array<{
    id: number;
    homeworkScore: number | null;
    testScore: number | null;
    note: string | null;
    lesson: { date: string; group: { name: string } };
  }>;
  payments: Array<{
    id: number;
    amount: number;
    method: string;
    paidAt: string;
    voidedAt: string | null;
  }>;
  balance: { debt: number; totalInvoiced: number; totalPaid: number } | null;
}

export function StudentProfilePage() {
  const { id } = useParams();
  const { user } = useAuth();
  const [student, setStudent] = useState<StudentProfile | null>(null);

  const load = () => {
    apiFetch<StudentProfile>(`/students/${id}`).then(setStudent);
  };

  useEffect(() => {
    load();
  }, [id]);

  const archiveStudent = async () => {
    if (!window.confirm("O'quvchini arxivlashni tasdiqlaysizmi?")) return;
    await apiFetch(`/students/${id}/archive`, { method: "POST" });
    load();
  };

  if (!student) return <div className="text-slate-500">Yuklanmoqda...</div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight">{student.fullName}</h1>
          <div className="text-sm text-slate-500">
            Tel: {student.phone} · Holat: {student.status}
          </div>
        </div>
        {user?.role !== "TEACHER" && (
          <button
            onClick={archiveStudent}
            className="px-3 py-1.5 bg-rose-50 text-rose-700 rounded-lg text-sm hover:bg-rose-100"
          >
            Arxivlash
          </button>
        )}
      </div>

      {student.balance && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="glass-card p-4">
            <div className="text-xs text-slate-500">Jami hisob</div>
            <div className="text-lg font-bold">{formatMoney(student.balance.totalInvoiced)}</div>
          </div>
          <div className="glass-card p-4">
            <div className="text-xs text-slate-500">To'langan</div>
            <div className="text-lg font-bold text-emerald-600">
              {formatMoney(student.balance.totalPaid)}
            </div>
          </div>
          <div className="glass-card p-4">
            <div className="text-xs text-slate-500">Balans / Qarz</div>
            <div
              className={`text-lg font-bold ${
                student.balance.debt > 0 ? "text-rose-600" : "text-emerald-600"
              }`}
            >
              {student.balance.debt > 0
                ? `Qarz: ${formatMoney(student.balance.debt)}`
                : `Avans: ${formatMoney(Math.abs(student.balance.debt))}`}
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="glass-card p-4 space-y-3">
          <h2 className="font-semibold">Guruhlar</h2>
          {student.enrollments.map((e) => (
            <div key={e.id} className="p-2 bg-slate-50 rounded text-sm flex justify-between">
              <span>
                {e.group.name} ({e.group.course.name})
              </span>
              <span className="text-xs text-slate-500">
                {e.leftAt ? `Ketgan: ${e.leftAt.slice(0, 10)}` : "Faol"}
              </span>
            </div>
          ))}
        </div>

        <div className="glass-card p-4 space-y-3">
          <h2 className="font-semibold">Ota-ona</h2>
          {student.guardians.length === 0 ? (
            <p className="text-sm text-slate-500">Kiritilmagan</p>
          ) : (
            student.guardians.map((g, idx) => (
              <div key={idx} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span>{g.phone}</span>
                {g.telegramChatId ? (
                  <span className="inline-flex items-center rounded-full bg-[var(--color-ok-wash)] px-2.5 py-0.5 text-xs font-semibold text-[var(--color-ok-ink)]">
                    ● Active (Telegram botga ulangan)
                  </span>
                ) : (
                  <span className="inline-flex items-center rounded-full bg-[var(--color-miss-wash)] px-2.5 py-0.5 text-xs font-semibold text-[var(--color-miss-ink)]">
                    ○ Azo bo'lmagan
                  </span>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      <div className="glass-card p-4 space-y-3">
        <h2 className="font-semibold">Oxirgi davomatlar</h2>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
          {student.attendances.map((a) => (
            <div key={a.id} className="p-2 bg-slate-50 rounded text-xs">
              <div className="font-medium">{a.lesson.date.slice(0, 10)}</div>
              <div>{a.lesson.group.name}</div>
              <div className="font-semibold text-indigo-600">{a.status}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
