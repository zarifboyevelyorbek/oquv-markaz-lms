import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { apiFetch } from "../api/client";
import { useAuth } from "../context/AuthContext";

interface LessonListItem {
  id: number;
  date: string;
  startTime: string;
  endTime: string;
  status: string;
  group: { id: number; name: string };
}

interface LessonDetail {
  id: number;
  date: string;
  startTime: string;
  endTime: string;
  isLessonTimeNow: boolean;
  group: {
    id: number;
    name: string;
    enrollments: Array<{
      student: { id: number; fullName: string };
    }>;
  };
  attendances: Array<{ studentId: number; status: string }>;
  grades: Array<{
    studentId: number;
    homeworkScore: number | null;
    testScore: number | null;
    note: string | null;
  }>;
}

type AttStatus = "PRESENT" | "LATE" | "ABSENT" | "EXCUSED";

const STATUS_BUTTONS: Array<{ value: AttStatus; label: string; color: string }> = [
  { value: "PRESENT", label: "Keldi", color: "bg-emerald-600 text-white shadow-sm shadow-emerald-500/30" },
  { value: "LATE", label: "Kechikdi", color: "bg-amber-500 text-white shadow-sm shadow-amber-500/30" },
  { value: "ABSENT", label: "Kelmadi", color: "bg-rose-600 text-white shadow-sm shadow-rose-500/30" },
  { value: "EXCUSED", label: "Sababli", color: "bg-sky-600 text-white shadow-sm shadow-sky-500/30" },
];

export function AttendancePage() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const initialLessonId = searchParams.get("lessonId");

  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tashkent" }).format(
    new Date()
  );
  const [lessons, setLessons] = useState<LessonListItem[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(
    initialLessonId ? Number(initialLessonId) : null
  );
  const [detail, setDetail] = useState<LessonDetail | null>(null);
  const [statuses, setStatuses] = useState<Record<number, AttStatus>>({});
  const [hwScores, setHwScores] = useState<Record<number, string>>({});
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    apiFetch<LessonListItem[]>(`/lessons?from=${today}&to=${today}`).then((list) => {
      setLessons(list);
      if (!selectedId && list.length > 0) {
        setSelectedId(list[0].id);
      }
    });
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    setMessage("");
    setError("");
    apiFetch<LessonDetail>(`/lessons/${selectedId}`).then((d) => {
      setDetail(d);
      const map: Record<number, AttStatus> = {};
      const hw: Record<number, string> = {};
      for (const e of d.group.enrollments) {
        const existing = d.attendances.find((a) => a.studentId === e.student.id);
        map[e.student.id] = (existing?.status as AttStatus) || "PRESENT";
        const g = d.grades.find((gr) => gr.studentId === e.student.id);
        hw[e.student.id] =
          g?.homeworkScore !== null && g?.homeworkScore !== undefined ? String(g.homeworkScore) : "";
      }
      setStatuses(map);
      setHwScores(hw);
    });
  }, [selectedId]);

  const handleSave = async () => {
    if (!detail) return;
    setSaving(true);
    setMessage("");
    setError("");
    try {
      const records = detail.group.enrollments.map((e) => ({
        studentId: e.student.id,
        status: statuses[e.student.id] || "PRESENT",
        homeworkScore: hwScores[e.student.id] ? Number(hwScores[e.student.id]) : null,
      }));
      const res = await apiFetch<{ savedCount: number; queuedNotifications: number }>(
        `/lessons/${detail.id}/attendance`,
        {
          method: "PUT",
          body: JSON.stringify({ records }),
        }
      );
      setMessage(
        `Saqlandi (${res.savedCount} o'quvchi). Ota-onalarga ${res.queuedNotifications} ta xabar navbatga qo'yildi.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Saqlashda xatolik yuz berdi");
    } finally {
      setSaving(false);
    }
  };

  const blockedByTime = user?.role === "TEACHER" && detail !== null && !detail.isLessonTimeNow;

  return (
    <div className="space-y-4 max-w-2xl mx-auto">
      <div>
        <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-slate-900">Bugungi davomat</h1>
        <p className="text-sm text-slate-500">Guruhni tanlang va o'quvchilarni belgilang</p>
      </div>

      <select
        value={selectedId || ""}
        onChange={(e) => setSelectedId(Number(e.target.value))}
        className="w-full px-4 py-3 glass-input text-sm font-medium"
      >
        <option value="">Darsni tanlang</option>
        {lessons.map((l) => (
          <option key={l.id} value={l.id}>
            {l.startTime}–{l.endTime} · {l.group.name} ({l.status})
          </option>
        ))}
      </select>

      {blockedByTime && detail && (
        <div className="glass-card p-3.5 bg-amber-500/15 border-amber-400/50 text-amber-900 text-sm">
          ⚠️ Hozir dars vaqti emas! Yo'qlama faqat dars vaqtida ({detail.startTime}–{detail.endTime}) amal qiladi.
        </div>
      )}

      {error && (
        <div className="glass-card p-3.5 bg-rose-500/15 border-rose-400/50 text-rose-800 text-sm">
          {error}
        </div>
      )}

      {message && (
        <div className="glass-card p-3.5 bg-emerald-500/15 border-emerald-400/50 text-emerald-900 text-sm">
          {message}
        </div>
      )}

      {detail && (
        <div className="space-y-3">
          {detail.group.enrollments.map((e, idx) => {
            const st = statuses[e.student.id] || "PRESENT";
            return (
              <div key={e.student.id} className="glass-card p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-900">
                    {idx + 1}. {e.student.fullName}
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    placeholder="Baho"
                    value={hwScores[e.student.id] || ""}
                    onChange={(ev) =>
                      setHwScores((p) => ({ ...p, [e.student.id]: ev.target.value }))
                    }
                    className="w-20 px-2.5 py-1.5 glass-input text-xs text-center"
                  />
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {STATUS_BUTTONS.map((btn) => (
                    <button
                      type="button"
                      key={btn.value}
                      onClick={() =>
                        setStatuses((p) => ({ ...p, [e.student.id]: btn.value }))
                      }
                      className={`py-2.5 rounded-xl text-xs font-semibold transition ${
                        st === btn.value
                          ? btn.color
                          : "bg-white/60 text-slate-700 hover:bg-white border border-white/70"
                      }`}
                    >
                      {btn.label}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}

          <button
            onClick={handleSave}
            disabled={saving || blockedByTime}
            className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl shadow-sm disabled:opacity-50"
          >
            {saving ? "Saqlanmoqda..." : "Saqlash"}
          </button>
        </div>
      )}
    </div>
  );
}
