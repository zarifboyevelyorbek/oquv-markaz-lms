import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiFetch, formatMoney } from "../api/client";
import { useAuth } from "../context/AuthContext";

interface DashboardData {
  todayLessons: Array<{
    id: number;
    startTime: string;
    endTime: string;
    status: string;
    group: {
      id: number;
      name: string;
      course: { name: string };
      teacher: { fullName: string };
      _count: { enrollments: number };
    };
    _count: { attendances: number };
  }>;
  todayRevenue?: number;
  todayAbsentCount?: number;
  activeStudentsCount?: number;
  newStudentsThisMonth?: number;
  leftStudentsThisMonth?: number;
  debtorsCount?: number;
  totalDebt?: number;
  leadConversionRate?: number;
  groupFillRates?: Array<{
    id: number;
    name: string;
    current: number;
    max: number;
    percent: number;
  }>;
}

export function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);

  useEffect(() => {
    apiFetch<DashboardData>("/reports/dashboard").then(setData).catch(console.error);
  }, []);

  if (!data) return <div className="text-slate-500">Yuklanmoqda...</div>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-slate-900">Bosh sahifa</h1>
        <p className="text-sm text-slate-500 mt-0.5">Bugungi holat va asosiy ko'rsatkichlar</p>
      </div>

      {user?.role !== "TEACHER" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="glass-card p-5">
            <div className="text-xs font-medium text-slate-500">Bugungi tushum</div>
            <div className="font-display text-xl sm:text-2xl font-bold tracking-tight text-emerald-600 mt-1.5">
              {formatMoney(data.todayRevenue)}
            </div>
          </div>
          <div className="glass-card p-5">
            <div className="text-xs font-medium text-slate-500">Faol o'quvchilar</div>
            <div className="font-display text-xl sm:text-2xl font-bold tracking-tight text-slate-900 mt-1.5">
              {data.activeStudentsCount} ta
            </div>
            <div className="text-xs text-slate-500 mt-1">
              Bu oy: +{data.newStudentsThisMonth} / -{data.leftStudentsThisMonth}
            </div>
          </div>
          <div className="glass-card p-5">
            <div className="text-xs font-medium text-slate-500">
              Qarzdorlar ({data.debtorsCount} ta)
            </div>
            <div className="font-display text-xl sm:text-2xl font-bold tracking-tight text-rose-600 mt-1.5">
              {formatMoney(data.totalDebt)}
            </div>
          </div>
          <div className="glass-card p-5">
            <div className="text-xs font-medium text-slate-500">Kelmaganlar / Lid konversiya</div>
            <div className="font-display text-xl sm:text-2xl font-bold tracking-tight text-amber-600 mt-1.5">
              {data.todayAbsentCount} ta / {data.leadConversionRate}%
            </div>
          </div>
        </div>
      )}

      <div className="glass-card p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-slate-900">Bugungi darslar</h2>
          <Link to="/attendance" className="text-sm font-medium text-indigo-600 hover:underline">
            Davomatga o'tish →
          </Link>
        </div>

        {data.todayLessons.length === 0 ? (
          <p className="text-sm text-slate-500">Bugun darslar yo'q.</p>
        ) : (
          <div className="space-y-2.5">
            {data.todayLessons.map((l) => (
              <div
                key={l.id}
                className="flex flex-wrap items-center justify-between p-3.5 rounded-xl bg-white/55 border border-white/80 gap-2"
              >
                <div>
                  <div className="font-semibold text-slate-900">
                    {l.startTime}–{l.endTime} · {l.group.name}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {l.group.course.name} · O'qituvchi: {l.group.teacher.fullName}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs px-2.5 py-1 rounded-lg bg-white/70 border border-white text-slate-700 font-medium">
                    {l._count.attendances}/{l.group._count.enrollments} belgilandi
                  </span>
                  <Link
                    to={`/attendance?lessonId=${l.id}`}
                    className="px-3.5 py-1.5 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 shadow-sm"
                  >
                    Belgilash
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {data.groupFillRates && data.groupFillRates.length > 0 && (
        <div className="glass-card p-5">
          <h2 className="text-lg font-semibold text-slate-900 mb-4">Guruhlar to'lganligi</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {data.groupFillRates.map((g) => (
              <div key={g.id} className="p-3.5 rounded-xl bg-white/55 border border-white/80">
                <div className="flex justify-between text-sm font-medium mb-1.5">
                  <span>{g.name}</span>
                  <span className="text-slate-600">
                    {g.current}/{g.max} ({g.percent}%)
                  </span>
                </div>
                <div className="w-full h-2 bg-slate-200/70 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-indigo-500 to-violet-500 rounded-full"
                    style={{ width: `${Math.min(100, g.percent)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
