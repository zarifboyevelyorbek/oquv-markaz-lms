import { useState } from "react";
import { apiFetch } from "../api/client";

export function ReportsPage() {
  const [importType, setImportType] = useState("students");
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<Record<string, unknown> | null>(null);

  const downloadExport = async (type: string) => {
    const token = localStorage.getItem("token");
    const res = await fetch(`/api/v1/reports/export/${type}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${type}.xlsx`;
    a.click();
  };

  const runImport = async (dryRun: boolean) => {
    if (!file) return alert("Excel fayl tanlang");
    const form = new FormData();
    form.append("file", file);
    form.append("type", importType);
    form.append("dryRun", String(dryRun));
    const res = await apiFetch<Record<string, unknown>>("/import", {
      method: "POST",
      body: form,
    });
    setResult(res);
  };

  return (
    <div className="space-y-6">
      <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight">Hisobotlar va Excel Import</h1>

      <div className="glass-card p-5 space-y-3">
        <h2 className="font-semibold">Excel'ga yuklab olish</h2>
        <div className="flex flex-wrap gap-3">
          <button
            onClick={() => downloadExport("students")}
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl shadow-sm text-sm"
          >
            O'quvchilar (.xlsx)
          </button>
          <button
            onClick={() => downloadExport("debtors")}
            className="px-4 py-2 bg-rose-600 text-white rounded-lg text-sm"
          >
            Qarzdorlar (.xlsx)
          </button>
          <button
            onClick={() => downloadExport("payments")}
            className="px-4 py-2 bg-gradient-to-r from-indigo-600 to-violet-600 text-white rounded-xl shadow-sm text-sm"
          >
            To'lovlar (.xlsx)
          </button>
        </div>
      </div>

      <div className="glass-card p-5 space-y-4">
        <h2 className="font-semibold">Excel'dan import qilish</h2>
        <div className="flex flex-wrap gap-3 items-center">
          <select
            value={importType}
            onChange={(e) => setImportType(e.target.value)}
            className="px-3 py-2 glass-input text-sm"
          >
            <option value="teachers">teachers.xlsx</option>
            <option value="courses">courses.xlsx</option>
            <option value="groups">groups.xlsx</option>
            <option value="students">students.xlsx</option>
            <option value="enrollments">enrollments.xlsx</option>
            <option value="balances">balances.xlsx</option>
            <option value="payments">payments.xlsx</option>
          </select>
          <input
            type="file"
            accept=".xlsx,.xls"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
            className="text-sm"
          />
          <button
            onClick={() => runImport(true)}
            className="px-4 py-2 bg-amber-500 text-white rounded-lg text-sm"
          >
            Sinov rejimida tekshirish
          </button>
          <button
            onClick={() => runImport(false)}
            className="px-4 py-2 bg-gradient-to-r from-indigo-600 to-violet-600 text-white rounded-xl shadow-sm text-sm"
          >
            Bazaga yozish
          </button>
        </div>

        {result && (
          <pre className="p-3 bg-slate-900 text-slate-100 rounded-lg text-xs overflow-x-auto">
            {JSON.stringify(result, null, 2)}
          </pre>
        )}
      </div>
    </div>
  );
}
