import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiFetch } from "../api/client";
import { useAuth } from "../context/AuthContext";

interface Lesson {
  id: number;
  date: string;
  startTime: string;
  endTime: string;
  status: string;
  group: {
    id: number;
    name: string;
    course: { name: string };
    teacher: { fullName: string };
  };
}

export function SchedulePage() {
  const { user } = useAuth();
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tashkent" }).format(
    new Date()
  );
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const [lessons, setLessons] = useState<Lesson[]>([]);

  const load = () => {
    apiFetch<Lesson[]>(`/lessons?from=${from}&to=${to}`).then(setLessons);
  };

  useEffect(() => {
    load();
  }, [from, to]);

  const cancelLesson = async (id: number) => {
    if (!window.confirm("Darsni bekor qilasizmi?")) return;
    await apiFetch(`/lessons/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ status: "CANCELLED" }),
    });
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight">Dars jadvali</h1>
        <div className="flex flex-wrap gap-2 items-center">
          <input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="px-3 py-1.5 glass-input text-sm bg-white"
          />
          <span>—</span>
          <input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="px-3 py-1.5 glass-input text-sm bg-white"
          />
        </div>
      </div>

      <div className="glass-card overflow-x-auto">
        <table className="w-full min-w-[580px] text-sm text-left">
          <thead className="bg-white/40 text-slate-700">
            <tr>
              <th className="p-3">Sana</th>
              <th className="p-3">Vaqt</th>
              <th className="p-3">Guruh</th>
              <th className="p-3">O'qituvchi</th>
              <th className="p-3">Holat</th>
              <th className="p-3">Amal</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/50">
            {lessons.map((l) => (
              <tr key={l.id} className="hover:bg-white/45">
                <td className="p-3">{l.date.slice(0, 10)}</td>
                <td className="p-3 font-medium">
                  {l.startTime}–{l.endTime}
                </td>
                <td className="p-3">
                  {l.group.name} <span className="text-xs text-slate-400">({l.group.course.name})</span>
                </td>
                <td className="p-3">{l.group.teacher.fullName}</td>
                <td className="p-3">
                  <span
                    className={`px-2 py-0.5 rounded text-xs ${
                      l.status === "COMPLETED"
                        ? "bg-emerald-50 text-emerald-700"
                        : l.status === "CANCELLED"
                          ? "bg-rose-50 text-rose-700"
                          : "bg-slate-100 text-slate-700"
                    }`}
                  >
                    {l.status}
                  </span>
                </td>
                <td className="p-3 flex flex-wrap gap-2">
                  <Link
                    to={`/attendance?lessonId=${l.id}`}
                    className="px-2.5 py-1 bg-indigo-600 text-white rounded text-xs"
                  >
                    Davomat
                  </Link>
                  {user?.role !== "TEACHER" && l.status === "SCHEDULED" && (
                    <button
                      onClick={() => cancelLesson(l.id)}
                      className="px-2.5 py-1 bg-rose-50 text-rose-700 rounded text-xs"
                    >
                      Bekor qilish
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
