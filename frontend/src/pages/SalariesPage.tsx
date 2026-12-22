import { useEffect, useState } from "react";
import { apiFetch, formatMoney } from "../api/client";
import { useAuth } from "../context/AuthContext";

interface Salary {
  id: number;
  period: string;
  amount: number;
  advanceAmount: number;
  paidAmount: number;
  status: string;
  teacher: { fullName: string; salaryMethod: string; salaryRate: number };
}

export function SalariesPage() {
  const { user } = useAuth();
  const [period, setPeriod] = useState(new Date().toISOString().slice(0, 7));
  const [salaries, setSalaries] = useState<Salary[]>([]);

  const load = () => {
    apiFetch<Salary[]>(`/salaries?period=${period}`).then(setSalaries);
  };

  useEffect(() => {
    load();
  }, [period]);

  const calculate = async () => {
    await apiFetch("/salaries/calculate", {
      method: "POST",
      body: JSON.stringify({ period }),
    });
    load();
  };

  const paySalary = async (id: number) => {
    const val = window.prompt("To'lanadigan summa (so'm):");
    if (!val) return;
    await apiFetch(`/salaries/${id}/pay`, {
      method: "POST",
      body: JSON.stringify({ amount: Number(val) }),
    });
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight">O'qituvchi oyliklari</h1>
        <div className="flex flex-wrap gap-2">
          <input
            type="month"
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            className="px-3 py-1.5 glass-input bg-white text-sm"
          />
          {user?.role === "DIRECTOR" && (
            <button
              onClick={calculate}
              className="px-4 py-1.5 bg-gradient-to-r from-indigo-600 to-violet-600 text-white rounded-xl shadow-sm text-sm"
            >
              Hisoblash
            </button>
          )}
        </div>
      </div>

      <div className="glass-card overflow-x-auto">
        <table className="w-full min-w-[580px] text-sm text-left">
          <thead className="bg-white/40 text-slate-700">
            <tr>
              <th className="p-3">O'qituvchi</th>
              <th className="p-3">Usul</th>
              <th className="p-3">Hisoblangan</th>
              <th className="p-3">To'langan</th>
              <th className="p-3">Qoldiq</th>
              <th className="p-3">Holat</th>
              {user?.role === "DIRECTOR" && <th className="p-3">Amal</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-white/50">
            {salaries.map((s) => (
              <tr key={s.id}>
                <td className="p-3 font-medium">{s.teacher.fullName}</td>
                <td className="p-3">{s.teacher.salaryMethod}</td>
                <td className="p-3 font-semibold">{formatMoney(s.amount)}</td>
                <td className="p-3 text-emerald-600">{formatMoney(s.paidAmount)}</td>
                <td className="p-3 text-rose-600">
                  {formatMoney(Math.max(0, s.amount - s.paidAmount))}
                </td>
                <td className="p-3">{s.status}</td>
                {user?.role === "DIRECTOR" && (
                  <td className="p-3">
                    <button
                      onClick={() => paySalary(s.id)}
                      className="px-2.5 py-1 bg-emerald-600 text-white rounded text-xs"
                    >
                      To'lash
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
