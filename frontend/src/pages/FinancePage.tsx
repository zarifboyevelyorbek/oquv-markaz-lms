import React, { useEffect, useState } from "react";
import { apiFetch, formatMoney } from "../api/client";

interface Account {
  id: number;
  name: string;
  type: string;
  balance: number;
}

interface Transaction {
  id: number;
  type: string;
  amount: number;
  date: string;
  note: string | null;
  account: { name: string };
  toAccount: { name: string } | null;
  category: { name: string } | null;
}

interface Summary {
  totalIncome: number;
  totalExpense: number;
  profit: number;
}

export function FinancePage() {
  const [period, setPeriod] = useState(new Date().toISOString().slice(0, 7));
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<Array<{ id: number; name: string }>>([]);
  const [txs, setTxs] = useState<Transaction[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);

  const [type, setType] = useState("EXPENSE");
  const [accountId, setAccountId] = useState("");
  const [toAccountId, setToAccountId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");

  const load = () => {
    apiFetch<Account[]>("/finance/accounts").then((accs) => {
      setAccounts(accs);
      if (!accountId && accs.length > 0) setAccountId(String(accs[0].id));
    });
    apiFetch<Array<{ id: number; name: string }>>("/finance/categories").then(setCategories);
    apiFetch<Transaction[]>("/finance/transactions").then(setTxs);
    apiFetch<Summary>(`/finance/summary?period=${period}`).then(setSummary);
  };

  useEffect(() => {
    load();
  }, [period]);

  const createTx = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch("/finance/transactions", {
      method: "POST",
      body: JSON.stringify({
        type,
        accountId: Number(accountId),
        toAccountId: type === "TRANSFER" && toAccountId ? Number(toAccountId) : null,
        categoryId: type === "EXPENSE" && categoryId ? Number(categoryId) : null,
        amount: Number(amount),
        note: note || null,
      }),
    });
    setAmount("");
    setNote("");
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight">Moliya</h1>
        <input
          type="month"
          value={period}
          onChange={(e) => setPeriod(e.target.value)}
          className="px-3 py-1.5 glass-input bg-white text-sm"
        />
      </div>

      {summary && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="glass-card p-4">
            <div className="text-xs text-slate-500">Oylik daromad</div>
            <div className="text-xl font-bold text-emerald-600">
              {formatMoney(summary.totalIncome)}
            </div>
          </div>
          <div className="glass-card p-4">
            <div className="text-xs text-slate-500">Oylik xarajat</div>
            <div className="text-xl font-bold text-rose-600">
              {formatMoney(summary.totalExpense)}
            </div>
          </div>
          <div className="glass-card p-4">
            <div className="text-xs text-slate-500">Sof foyda</div>
            <div className="text-xl font-bold text-indigo-600">
              {formatMoney(summary.profit)}
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {accounts.map((a) => (
          <div key={a.id} className="glass-card p-4">
            <div className="text-xs text-slate-500">{a.type}</div>
            <div className="font-semibold">{a.name}</div>
            <div className="text-lg font-bold mt-1">{formatMoney(a.balance)}</div>
          </div>
        ))}
      </div>

      <form
        onSubmit={createTx}
        className="glass-card p-4 grid grid-cols-1 md:grid-cols-6 gap-3"
      >
        <select
          value={type}
          onChange={(e) => setType(e.target.value)}
          className="px-3 py-2 glass-input text-sm"
        >
          <option value="EXPENSE">Xarajat</option>
          <option value="INCOME">Kirim</option>
          <option value="TRANSFER">O'tkazma</option>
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
        {type === "TRANSFER" ? (
          <select
            required
            value={toAccountId}
            onChange={(e) => setToAccountId(e.target.value)}
            className="px-3 py-2 glass-input text-sm"
          >
            <option value="">Qayerga...</option>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        ) : (
          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="px-3 py-2 glass-input text-sm"
          >
            <option value="">Toifa tanlang</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        )}
        <input
          required
          type="number"
          placeholder="Summa"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          className="px-3 py-2 glass-input text-sm"
        />
        <input
          placeholder="Izoh"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          className="px-3 py-2 glass-input text-sm"
        />
        <button className="px-4 py-2 bg-gradient-to-r from-indigo-600 to-violet-600 text-white rounded-xl shadow-sm text-sm">
          Saqlash
        </button>
      </form>

      <div className="glass-card overflow-x-auto">
        <table className="w-full min-w-[580px] text-sm text-left">
          <thead className="bg-white/40 text-slate-700">
            <tr>
              <th className="p-3">Sana</th>
              <th className="p-3">Turi</th>
              <th className="p-3">Hisob</th>
              <th className="p-3">Toifa</th>
              <th className="p-3">Summa</th>
              <th className="p-3">Izoh</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/50">
            {txs.map((t) => (
              <tr key={t.id}>
                <td className="p-3">{t.date.slice(0, 10)}</td>
                <td className="p-3">{t.type}</td>
                <td className="p-3">
                  {t.account.name}
                  {t.toAccount ? ` → ${t.toAccount.name}` : ""}
                </td>
                <td className="p-3">{t.category?.name || "—"}</td>
                <td className="p-3 font-semibold">{formatMoney(t.amount)}</td>
                <td className="p-3">{t.note || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
