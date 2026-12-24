import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiFetch, formatMoney } from "../api/client";
import { useAuth } from "../context/AuthContext";

interface Course {
  id: number;
  name: string;
  monthlyPrice: number;
  durationMonths: number;
}

interface Teacher {
  id: number;
  fullName: string;
}

interface Group {
  id: number;
  name: string;
  course: Course;
  teacher: Teacher;
  maxStudents: number;
  scheduleSlots: Array<{ dayOfWeek: number; startTime: string; endTime: string }>;
  _count: { enrollments: number };
}

interface Student {
  id: number;
  fullName: string;
  phone: string;
}

const DAYS = ["", "Du", "Se", "Ch", "Pa", "Ju", "Sh", "Ya"];

export function GroupsPage() {
  const { user } = useAuth();
  const [courses, setCourses] = useState<Course[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [error, setError] = useState("");

  // Course form
  const [cName, setCName] = useState("");
  const [cPrice, setCPrice] = useState("");

  // Group form
  const [gName, setGName] = useState("");
  const [gCourseId, setGCourseId] = useState("");
  const [gTeacherId, setGTeacherId] = useState("");
  const [gDays, setGDays] = useState<number[]>([1, 3, 5]);
  const [gStart, setGStart] = useState("09:00");
  const [gEnd, setGEnd] = useState("10:30");

  // Enroll form
  const [selectedGroupId, setSelectedGroupId] = useState<number | null>(null);
  const [enrollStudentId, setEnrollStudentId] = useState("");

  // Group detail view
  const [viewingGroup, setViewingGroup] = useState<{
    id: number;
    name: string;
    course: { name: string };
    teacher: { fullName: string };
    enrollments: Array<{
      id: number;
      leftAt: string | null;
      student: { id: number; fullName: string; phone: string };
    }>;
  } | null>(null);

  const openGroup = async (groupId: number) => {
    const detail = await apiFetch<NonNullable<typeof viewingGroup>>(`/groups/${groupId}`);
    setViewingGroup(detail);
  };

  const load = () => {
    apiFetch<Course[]>("/courses").then(setCourses);
    apiFetch<Group[]>("/groups").then(setGroups);
    if (user?.role !== "TEACHER") {
      apiFetch<Teacher[]>("/users/teachers").then(setTeachers);
      apiFetch<Student[]>("/students").then(setStudents);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const createCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch("/courses", {
      method: "POST",
      body: JSON.stringify({ name: cName, monthlyPrice: Number(cPrice), durationMonths: 6 }),
    });
    setCName("");
    setCPrice("");
    load();
  };

  const createGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      await apiFetch("/groups", {
        method: "POST",
        body: JSON.stringify({
          name: gName,
          courseId: Number(gCourseId),
          teacherId: Number(gTeacherId),
          startDate: new Date().toISOString().slice(0, 10),
          scheduleSlots: gDays.map((d) => ({ dayOfWeek: d, startTime: gStart, endTime: gEnd })),
        }),
      });
      setGName("");
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Xatolik");
    }
  };

  const enrollStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedGroupId || !enrollStudentId) return;
    await apiFetch(`/groups/${selectedGroupId}/students`, {
      method: "POST",
      body: JSON.stringify({ studentId: Number(enrollStudentId) }),
    });
    setSelectedGroupId(null);
    setEnrollStudentId("");
    load();
  };

  const toggleDay = (d: number) => {
    setGDays((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d]));
  };

  return (
    <div className="space-y-6">
      <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight">Guruhlar va kurslar</h1>

      {user?.role !== "TEACHER" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form onSubmit={createCourse} className="glass-card p-4 space-y-3">
            <h2 className="font-semibold">Yangi kurs</h2>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                required
                placeholder="Kurs nomi"
                value={cName}
                onChange={(e) => setCName(e.target.value)}
                className="flex-1 px-3 py-2 glass-input text-sm"
              />
              <input
                required
                type="number"
                placeholder="Oylik narx (so'm)"
                value={cPrice}
                onChange={(e) => setCPrice(e.target.value)}
                className="w-full sm:w-40 px-3 py-2 glass-input text-sm"
              />
              <button className="btn btn-primary w-full sm:w-auto">
                Qo'shish
              </button>
            </div>
            <div className="flex flex-wrap gap-2 pt-2">
              {courses.map((c) => (
                <span key={c.id} className="px-2.5 py-1 bg-slate-100 rounded-lg text-xs">
                  {c.name} — {formatMoney(c.monthlyPrice)}
                </span>
              ))}
            </div>
          </form>

          <form onSubmit={createGroup} className="glass-card p-4 space-y-3">
            <h2 className="font-semibold">Yangi guruh</h2>
            {error && <div className="text-xs text-red-600 bg-red-50 p-2 rounded">{error}</div>}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                required
                placeholder="Guruh nomi (ENG-102)"
                value={gName}
                onChange={(e) => setGName(e.target.value)}
                className="px-3 py-2 glass-input text-sm"
              />
              <select
                required
                value={gCourseId}
                onChange={(e) => setGCourseId(e.target.value)}
                className="px-3 py-2 glass-input text-sm"
              >
                <option value="">Kurs tanlang</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <select
                required
                value={gTeacherId}
                onChange={(e) => setGTeacherId(e.target.value)}
                className="px-3 py-2 glass-input text-sm"
              >
                <option value="">O'qituvchi tanlang</option>
                {teachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.fullName}
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-[1fr_auto_1fr] gap-1.5 items-center">
                <input
                  type="time"
                  value={gStart}
                  onChange={(e) => setGStart(e.target.value)}
                  className="px-2 py-2 glass-input text-sm w-full min-w-0"
                />
                <span className="text-ink-soft">–</span>
                <input
                  type="time"
                  value={gEnd}
                  onChange={(e) => setGEnd(e.target.value)}
                  className="px-2 py-2 glass-input text-sm w-full min-w-0"
                />
              </div>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex flex-wrap gap-1.5">
                {[1, 2, 3, 4, 5, 6].map((d) => (
                  <button
                    type="button"
                    key={d}
                    onClick={() => toggleDay(d)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-medium ${
                      gDays.includes(d)
                        ? "bg-[var(--color-accent)] text-white"
                        : "bg-white/70 text-slate-700 border border-[var(--color-line)]"
                    }`}
                  >
                    {DAYS[d]}
                  </button>
                ))}
              </div>
              <button className="btn btn-primary w-full sm:w-auto">
                + Guruh yaratish
              </button>
            </div>
          </form>
        </div>
      )}

      {selectedGroupId && (
        <form
          onSubmit={enrollStudent}
          className="bg-indigo-50 p-4 rounded-xl border border-indigo-200 flex flex-wrap gap-3 items-center"
        >
          <span className="text-sm font-medium">Guruhga o'quvchi qo'shish:</span>
          <select
            required
            value={enrollStudentId}
            onChange={(e) => setEnrollStudentId(e.target.value)}
            className="px-3 py-1.5 glass-input text-sm bg-white"
          >
            <option value="">O'quvchini tanlang</option>
            {students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.fullName} ({s.phone})
              </option>
            ))}
          </select>
          <button className="px-3 py-1.5 bg-gradient-to-r from-indigo-600 to-violet-600 text-white rounded-xl shadow-sm text-sm">
            Qo'shish
          </button>
          <button
            type="button"
            onClick={() => setSelectedGroupId(null)}
            className="px-3 py-1.5 bg-white border rounded-lg text-sm"
          >
            Bekor
          </button>
        </form>
      )}

      {viewingGroup && (
        <div className="glass-card p-5 border-indigo-200 space-y-3">
          <div className="flex justify-between items-center">
            <div>
              <h2 className="text-lg font-bold">{viewingGroup.name}</h2>
              <div className="text-xs text-slate-500">
                {viewingGroup.course.name} · O'qituvchi: {viewingGroup.teacher.fullName}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                to="/attendance"
                className="px-3 py-1.5 bg-gradient-to-r from-indigo-600 to-violet-600 text-white rounded-xl shadow-sm text-xs font-medium"
              >
                Yo'qlama qilish
              </Link>
              <button
                onClick={() => setViewingGroup(null)}
                className="px-3 py-1.5 bg-slate-100 rounded-lg text-xs"
              >
                Yopish
              </button>
            </div>
          </div>
          <div className="divide-y divide-white/50 text-sm">
            {viewingGroup.enrollments.filter((e) => !e.leftAt).length === 0 ? (
              <div className="text-slate-500 py-2">Guruhda faol o'quvchilar yo'q.</div>
            ) : (
              viewingGroup.enrollments
                .filter((e) => !e.leftAt)
                .map((e, idx) => (
                  <div key={e.id} className="py-2 flex justify-between">
                    <span>
                      {idx + 1}. {e.student.fullName}
                    </span>
                    <span className="text-xs text-slate-500">{e.student.phone}</span>
                  </div>
                ))
            )}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {groups.map((g) => (
          <div key={g.id} className="glass-card p-4 space-y-2">
            <div className="flex justify-between items-start">
              <div>
                <div className="font-bold text-slate-900">{g.name}</div>
                <div className="text-xs text-slate-500">{g.course.name}</div>
              </div>
              <span className="text-xs px-2 py-0.5 bg-indigo-50 text-indigo-700 rounded">
                {g._count.enrollments}/{g.maxStudents}
              </span>
            </div>
            <div className="text-xs text-slate-600">O'qituvchi: {g.teacher.fullName}</div>
            <div className="text-xs text-slate-600">
              Kunlar:{" "}
              {g.scheduleSlots
                .map((s) => `${DAYS[s.dayOfWeek]} ${s.startTime}-${s.endTime}`)
                .join(", ")}
            </div>
            <div className="flex flex-wrap gap-2 mt-2">
              <button
                onClick={() => openGroup(g.id)}
                className="flex-1 py-1.5 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 rounded-lg text-xs font-medium"
              >
                Guruhni ko'rish
              </button>
              {user?.role !== "TEACHER" && (
                <button
                  onClick={() => setSelectedGroupId(g.id)}
                  className="flex-1 py-1.5 bg-slate-100 hover:bg-slate-200 rounded-lg text-xs font-medium"
                >
                  + O'quvchi qo'shish
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
