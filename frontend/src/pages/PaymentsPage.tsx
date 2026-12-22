import React, { useEffect, useState } from "react";
import { apiFetch, formatMoney } from "../api/client";
import { useAuth } from "../context/AuthContext";

interface Payment {
  id: number;
  amount: number;
  method: string;
  period: string | null;
  paidAt: string;
  voidedAt: string | null;
  voidReason: string | null;
  student: { id: number; fullName: string; phone: string };
  account: { id: number; name: string };
  receivedBy: { fullName: string };
}

interface Student {
  id: number;
  fullName: string;
  phone: string;
}

interface Account {
  id: number;
  name: string;
}

export function PaymentsPage() {
  const { user } = useAuth();
  const [payments, setPayments] = useState<Payment[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [studentId, setStudentId] = useState("");
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("CASH");
  const [accountId, setAccountId] = useState("");
  const [period, setPeriod] = useState(new Date().toISOString().slice(0, 7));

  const load = () => {
    apiFetch<Payment[]>("/payments?includeVoided=true").then(setPayments);
  };

  useEffect(() => {
    load();
    apiFetch<Student[]>("/students").then(setStudents);
    apiFetch<Account[]>("/finance/accounts").then((accs) => {
      setAccounts(accs);
      if (accs.length > 0) setAccountId(String(accs[0].id));
    });
  }, []);

  const createPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch("/payments", {
        method: "POST",
        body: JSON.stringify({
          studentId: Number(studentId),
          amount: Number(amount),
          method,
          accountId: Number(accountId),
          period,
        }),
      });
      setAmount("");
      load();
    } catch (err) {
      alert(err instanceof Error ? err.message : "To'lov qabul qilishda xatolik");
    }
  };

  const generateInvoices = async () => {
    const res = await apiFetch<{ createdCount: number; skippedCount: number }>(
      "/invoices/generate",
      {
        method: "POST",
        body: JSON.stringify({ period }),
      }
    );
    alert(`Hisoblar yaratildi: ${res.createdCount} ta (o'tkazib yuborildi: ${res.skippedCount})`);
  };

  const voidPayment = async (id: number) => {
    const reason = window.prompt("Bekor qilish sababini kiriting:");
    if (!reason) return;
    await apiFetch(`/payments/${id}/void`, {
      method: "POST",
      body: JSON.stringify({ reason }),
    });
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight">To'lovlar</h1>
        <button
          onClick={generateInvoices}
          className="px-4 py-2 bg-slate-800 text-white rounded-lg text-sm hover:bg-slate-900"
        >
          {period} uchun oylik hisoblarni yaratish
        </button>
      </div>

      <form
        onSubmit={createPayment}
        className="glass-card p-4 grid grid-cols-1 md:grid-cols-6 gap-3"
      >
        <select
          required
          value={studentId}
          onChange={(e) => setStudentId(e.target.value)}
          className="px-3 py-2 glass-input text-sm"
        >
          <option value="">O'quvchi tanlang</option>
          {students.map((s) => (
            <option key={s.id} value={s.id}>
              {s.fullName}
            </option>
          ))}
        </select>
        <input
          required
          type="number"
          placeholder="Summa (so'm)"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          className="px-3 py-2 glass-input text-sm"
        />
        <select
          value={method}
          onChange={(e) => setMethod(e.target.value)}
          className="px-3 py-2 glass-input text-sm"
        >
          <option value="CASH">Naqd</option>
          <option value="CARD">Karta</option>
          <option value="BANK">Bank</option>
        </select>
        <select
          value={accountId}
          onChange={(e) => setAccountId(e.target.value)}
          className="px-3 py-2 glass-input text-sm"
        >
          {accounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
        <input
          type="month"
          value={period}
          onChange={(e) => setPeriod(e.target.value)}
          className="px-3 py-2 glass-input text-sm"
        />
        <button className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl shadow-sm text-sm font-medium">
          + To'lov qabul qilish
        </button>
      </form>

      <div className="glass-card overflow-x-auto">
        <table className="w-full min-w-[580px] text-sm text-left">
          <thead className="bg-white/40 text-slate-700">
            <tr>
              <th className="p-3">Sana</th>
              <th className="p-3">O'quvchi</th>
              <th className="p-3">Summa</th>
              <th className="p-3">Usul / Hisob</th>
              <th className="p-3">Qabul qildi</th>
              <th className="p-3">Amal</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/50">
            {payments.map((p) => (
              <tr key={p.id} className={p.voidedAt ? "bg-rose-50/50 text-slate-400" : ""}>
                <td className="p-3">{p.paidAt.slice(0, 10)}</td>
                <td className="p-3 font-medium">{p.student.fullName}</td>
                <td className="p-3 font-semibold">{formatMoney(p.amount)}</td>
                <td className="p-3">
                  {p.method} · {p.account.name}
                </td>
                <td className="p-3">{p.receivedBy.fullName}</td>
                <td className="p-3 flex flex-wrap gap-2">
                  <button
                    onClick={() => window.print()}
                    className="px-2 py-1 bg-slate-100 rounded text-xs"
                  >
                    Chek
                  </button>
                  {user?.role === "DIRECTOR" && !p.voidedAt && (
                    <button
                      onClick={() => voidPayment(p.id)}
                      className="px-2 py-1 bg-rose-100 text-rose-700 rounded text-xs"
                    >
                      Bekor qilish
                    </button>
                  )}
                  {p.voidedAt && <span className="text-xs text-rose-600">{p.voidReason}</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
