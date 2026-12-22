import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiFetch, formatMoney } from "../api/client";

interface Debtor {
  studentId: number;
  fullName: string;
  phone: string;
  groups: string[];
  debt: number;
  guardian: { fullName: string; phone: string } | null;
}

export function DebtorsPage() {
  const [debtors, setDebtors] = useState<Debtor[]>([]);

  useEffect(() => {
    apiFetch<Debtor[]>("/invoices/debtors").then(setDebtors);
  }, []);

  const total = debtors.reduce((acc, d) => acc + d.debt, 0);

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight">Qarzdorlar ro'yxati</h1>
        <div className="text-lg font-bold text-rose-600">Jami qarz: {formatMoney(total)}</div>
      </div>

      <div className="glass-card overflow-x-auto">
        <table className="w-full min-w-[580px] text-sm text-left">
          <thead className="bg-white/40 text-slate-700">
            <tr>
              <th className="p-3">O'quvchi</th>
              <th className="p-3">Telefon</th>
              <th className="p-3">Ota-ona</th>
              <th className="p-3">Guruhlar</th>
              <th className="p-3">Qarz summasi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/50">
            {debtors.map((d) => (
              <tr key={d.studentId} className="hover:bg-white/45">
                <td className="p-3 font-medium">
                  <Link to={`/students/${d.studentId}`} className="text-indigo-600 hover:underline">
                    {d.fullName}
                  </Link>
                </td>
                <td className="p-3">{d.phone}</td>
                <td className="p-3">
                  {d.guardian ? `${d.guardian.fullName} (${d.guardian.phone})` : "—"}
                </td>
                <td className="p-3">{d.groups.join(", ") || "—"}</td>
                <td className="p-3 font-bold text-rose-600">{formatMoney(d.debt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
