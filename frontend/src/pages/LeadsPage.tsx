import React, { useEffect, useState } from "react";
import { apiFetch } from "../api/client";

interface Lead {
  id: number;
  fullName: string;
  phone: string;
  source: string | null;
  status: string;
  nextCallAt: string | null;
  note: string | null;
  convertedStudentId: number | null;
  course: { id: number; name: string } | null;
}

interface Course {
  id: number;
  name: string;
}

const STATUS_LABELS: Record<string, string> = {
  NEW: "Yangi",
  CALLED: "Qo'ng'iroq qilindi",
  TRIAL: "Sinov darsi",
  ENROLLED: "Yozildi",
  REJECTED: "Rad etdi",
};

export function LeadsPage() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [search, setSearch] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [courseId, setCourseId] = useState("");
  const [source, setSource] = useState("");
  const [note, setNote] = useState("");

  const load = () => {
    apiFetch<Lead[]>(`/leads?search=${encodeURIComponent(search)}`).then(setLeads);
  };

  useEffect(() => {
    load();
    apiFetch<Course[]>("/courses").then(setCourses);
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch("/leads", {
      method: "POST",
      body: JSON.stringify({
        fullName,
        phone,
        courseId: courseId ? Number(courseId) : null,
        source: source || null,
        note: note || null,
      }),
    });
    setFullName("");
    setPhone("");
    setSource("");
    setNote("");
    load();
  };

  const updateStatus = async (id: number, status: string) => {
    await apiFetch(`/leads/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
    load();
  };

  const convertLead = async (id: number) => {
    await apiFetch(`/leads/${id}/convert`, { method: "POST", body: JSON.stringify({}) });
    load();
  };

  return (
    <div className="space-y-6">
      <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight">Lidlar (qiziqqanlar)</h1>

      <form
        onSubmit={handleCreate}
        className="glass-card p-4 grid grid-cols-1 md:grid-cols-6 gap-3"
      >
        <input
          required
          placeholder="F.I.Sh."
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          className="px-3 py-2 glass-input text-sm"
        />
        <input
          required
          placeholder="+998901234567"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          className="px-3 py-2 glass-input text-sm"
        />
        <select
          value={courseId}
          onChange={(e) => setCourseId(e.target.value)}
          className="px-3 py-2 glass-input text-sm"
        >
          <option value="">Kurs tanlang</option>
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <input
          placeholder="Manba (Instagram...)"
          value={source}
          onChange={(e) => setSource(e.target.value)}
          className="px-3 py-2 glass-input text-sm"
        />
        <input
          placeholder="Izoh"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          className="px-3 py-2 glass-input text-sm"
        />
        <button className="px-4 py-2 bg-gradient-to-r from-indigo-600 to-violet-600 text-white rounded-xl shadow-sm text-sm font-medium hover:bg-indigo-700">
          + Qo'shish
        </button>
      </form>

      <div className="glass-card overflow-x-auto">
        <div className="p-3 border-b flex flex-wrap gap-2">
          <input
            placeholder="Ism yoki telefon bo'yicha qidirish..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="px-3 py-1.5 glass-input text-sm w-full sm:w-64"
          />
          <button
            onClick={load}
            className="px-3 py-1.5 bg-slate-100 rounded-lg text-sm hover:bg-slate-200"
          >
            Qidirish
          </button>
        </div>

        <table className="w-full min-w-[580px] text-sm text-left">
          <thead className="bg-white/40 text-slate-700">
            <tr>
              <th className="p-3">Ism</th>
              <th className="p-3">Telefon</th>
              <th className="p-3">Kurs</th>
              <th className="p-3">Manba</th>
              <th className="p-3">Holat</th>
              <th className="p-3">Amal</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/50">
            {leads.map((l) => (
              <tr key={l.id} className="hover:bg-white/45">
                <td className="p-3 font-medium">{l.fullName}</td>
                <td className="p-3">{l.phone}</td>
                <td className="p-3">{l.course?.name || "—"}</td>
                <td className="p-3">{l.source || "—"}</td>
                <td className="p-3">
                  <select
                    value={l.status}
                    onChange={(e) => updateStatus(l.id, e.target.value)}
                    className="px-2 py-1 border rounded text-xs"
                  >
                    {Object.entries(STATUS_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="p-3">
                  {l.convertedStudentId ? (
                    <span className="text-xs text-emerald-600 font-medium">
                      O'quvchiga aylangan
                    </span>
                  ) : (
                    <button
                      onClick={() => convertLead(l.id)}
                      className="px-3 py-1 bg-emerald-600 text-white rounded text-xs hover:bg-emerald-700"
                    >
                      O'quvchiga aylantirish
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
