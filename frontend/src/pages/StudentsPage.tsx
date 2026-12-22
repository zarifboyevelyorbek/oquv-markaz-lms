import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiFetch } from "../api/client";
import { useAuth } from "../context/AuthContext";

interface Student {
  id: number;
  fullName: string;
  phone: string;
  status: string;
  guardians: Array<{ fullName: string; phone: string }>;
  enrollments: Array<{ group: { id: number; name: string } }>;
}

export function StudentsPage() {
  const { user } = useAuth();
  const [students, setStudents] = useState<Student[]>([]);
  const [search, setSearch] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [guardianName, setGuardianName] = useState("");
  const [guardianPhone, setGuardianPhone] = useState("");
  const [error, setError] = useState("");

  const load = () => {
    apiFetch<Student[]>(`/students?search=${encodeURIComponent(search)}`).then(setStudents);
  };

  useEffect(() => {
    load();
  }, []);

  const createStudent = async (force = false) => {
    setError("");
    try {
      await apiFetch("/students", {
        method: "POST",
        body: JSON.stringify({
          fullName,
          phone,
          guardianName,
          guardianPhone,
          force,
        }),
      });
      setFullName("");
      setPhone("");
      setGuardianName("");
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
    <div className="space-y-6">
      <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight">O'quvchilar</h1>

      {user?.role !== "TEACHER" && (
        <form
          onSubmit={handleSubmit}
          className="glass-card p-4 space-y-3"
        >
          {error && <div className="text-sm text-red-600">{error}</div>}
          <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
            <input
              required
              placeholder="O'quvchi F.I.Sh."
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="px-3 py-2 glass-input text-sm"
            />
            <input
              required
              placeholder="Telefon (+998...)"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="px-3 py-2 glass-input text-sm"
            />
            <input
              placeholder="Ota-ona ismi"
              value={guardianName}
              onChange={(e) => setGuardianName(e.target.value)}
              className="px-3 py-2 glass-input text-sm"
            />
            <input
              placeholder="Ota-ona telefoni"
              value={guardianPhone}
              onChange={(e) => setGuardianPhone(e.target.value)}
              className="px-3 py-2 glass-input text-sm"
            />
            <button className="px-4 py-2 bg-gradient-to-r from-indigo-600 to-violet-600 text-white rounded-xl shadow-sm text-sm font-medium hover:bg-indigo-700">
              + O'quvchi qo'shish
            </button>
          </div>
        </form>
      )}

      <div className="glass-card overflow-x-auto">
        <div className="p-3 border-b flex flex-wrap gap-2">
          <input
            placeholder="Qidirish..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="px-3 py-1.5 glass-input text-sm w-full sm:w-64"
          />
          <button onClick={load} className="px-3 py-1.5 bg-slate-100 rounded-lg text-sm">
            Qidirish
          </button>
        </div>

        <table className="w-full min-w-[580px] text-sm text-left">
          <thead className="bg-white/40 text-slate-700">
            <tr>
              <th className="p-3">F.I.Sh.</th>
              <th className="p-3">Telefon</th>
              <th className="p-3">Ota-ona</th>
              <th className="p-3">Guruhlar</th>
              <th className="p-3">Holat</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/50">
            {students.map((s) => (
              <tr key={s.id} className="hover:bg-white/45">
                <td className="p-3 font-medium">
                  <Link to={`/students/${s.id}`} className="text-indigo-600 hover:underline">
                    {s.fullName}
                  </Link>
                </td>
                <td className="p-3">{s.phone}</td>
                <td className="p-3">
                  {s.guardians[0]
                    ? `${s.guardians[0].fullName} (${s.guardians[0].phone})`
                    : "—"}
                </td>
                <td className="p-3">
                  {s.enrollments.map((e) => e.group.name).join(", ") || "—"}
                </td>
                <td className="p-3">
                  <span className="px-2 py-0.5 rounded bg-slate-100 text-xs">{s.status}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
