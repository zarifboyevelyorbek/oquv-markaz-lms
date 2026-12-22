import React, { useEffect, useState } from "react";
import { apiFetch } from "../api/client";

interface UserItem {
  id: number;
  fullName: string;
  login: string;
  phone: string | null;
  role: string;
  isActive: boolean;
  salaryMethod: string;
  salaryRate: number;
  groups: Array<{ id: number; name: string }>;
}

export function UsersPage() {
  const [users, setUsers] = useState<UserItem[]>([]);
  const [fullName, setFullName] = useState("");
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("TEACHER");
  const [phone, setPhone] = useState("");

  const load = () => {
    apiFetch<UserItem[]>("/users").then(setUsers);
  };

  useEffect(() => {
    load();
  }, []);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch("/users", {
        method: "POST",
        body: JSON.stringify({ fullName, login, password, role, phone }),
      });
      setFullName("");
      setLogin("");
      setPassword("");
      setPhone("");
      load();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Xodim qo'shishda xatolik");
    }
  };

  const toggleActive = async (u: UserItem) => {
    await apiFetch(`/users/${u.id}`, {
      method: "PATCH",
      body: JSON.stringify({ isActive: !u.isActive }),
    });
    load();
  };

  const resetPassword = async (u: UserItem) => {
    const newPassword = window.prompt(`${u.fullName} (${u.login}) uchun yangi parol kiriting (kamida 6 belgi):`);
    if (!newPassword) return;
    if (newPassword.length < 6) {
      alert("Parol kamida 6 belgidan iborat bo'lishi kerak");
      return;
    }
    await apiFetch(`/users/${u.id}`, {
      method: "PATCH",
      body: JSON.stringify({ password: newPassword }),
    });
    alert("Parol muvaffaqiyatli yangilandi");
  };

  return (
    <div className="space-y-6">
      <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight">Xodimlar</h1>

      <form
        onSubmit={create}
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
          placeholder="Login"
          value={login}
          onChange={(e) => setLogin(e.target.value)}
          className="px-3 py-2 glass-input text-sm"
        />
        <input
          required
          type="password"
          placeholder="Parol"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="px-3 py-2 glass-input text-sm"
        />
        <input
          placeholder="Telefon"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          className="px-3 py-2 glass-input text-sm"
        />
        <select
          value={role}
          onChange={(e) => setRole(e.target.value)}
          className="px-3 py-2 glass-input text-sm"
        >
          <option value="TEACHER">O'qituvchi</option>
          <option value="ADMIN">Administrator</option>
          <option value="DIRECTOR">Direktor</option>
        </select>
        <button className="px-4 py-2 bg-gradient-to-r from-indigo-600 to-violet-600 text-white rounded-xl shadow-sm text-sm">
          + Qo'shish
        </button>
      </form>

      <div className="glass-card overflow-x-auto">
        <table className="w-full min-w-[580px] text-sm text-left">
          <thead className="bg-white/40 text-slate-700">
            <tr>
              <th className="p-3">F.I.Sh.</th>
              <th className="p-3">Login</th>
              <th className="p-3">Rol</th>
              <th className="p-3">Guruhlar</th>
              <th className="p-3">Holat</th>
              <th className="p-3">Amal</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/50">
            {users.map((u) => (
              <tr key={u.id}>
                <td className="p-3 font-medium">{u.fullName}</td>
                <td className="p-3">{u.login}</td>
                <td className="p-3">{u.role}</td>
                <td className="p-3">{u.groups.map((g) => g.name).join(", ") || "—"}</td>
                <td className="p-3">{u.isActive ? "Faol" : "Bloklangan"}</td>
                <td className="p-3 flex flex-wrap gap-2">
                  <button
                    onClick={() => resetPassword(u)}
                    className="px-2.5 py-1 bg-indigo-50 text-indigo-700 rounded text-xs"
                  >
                    Parolni yangilash
                  </button>
                  <button
                    onClick={() => toggleActive(u)}
                    className="px-2.5 py-1 bg-slate-100 rounded text-xs"
                  >
                    {u.isActive ? "Bloklash" : "Faollashtirish"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
