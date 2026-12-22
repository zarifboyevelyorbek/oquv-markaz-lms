import React, { useEffect, useState } from "react";
import { apiFetch } from "../api/client";

export function SettingsPage() {
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [logs, setLogs] = useState<
    Array<{ id: number; action: string; entity: string; createdAt: string; user: { fullName: string } | null }>
  >([]);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    apiFetch<Record<string, string>>("/settings").then(setSettings);
    apiFetch<typeof logs>("/settings/audit-logs").then(setLogs);
  }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch("/settings", { method: "PUT", body: JSON.stringify(settings) });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className="space-y-6">
      <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight">Sozlamalar va Amallar jurnali</h1>

      <form onSubmit={save} className="glass-card p-5 space-y-4">
        <h2 className="font-semibold">Tizim va xabar shablonlari</h2>
        {Object.entries(settings).map(([k, v]) => (
          <div key={k}>
            <label className="block text-xs font-medium text-slate-600 mb-1">{k}</label>
            <input
              value={v}
              onChange={(e) => setSettings((p) => ({ ...p, [k]: e.target.value }))}
              className="w-full px-3 py-2 glass-input text-sm"
            />
          </div>
        ))}
        <button className="px-4 py-2 bg-gradient-to-r from-indigo-600 to-violet-600 text-white rounded-xl shadow-sm text-sm">
          {saved ? "Saqlandi!" : "Saqlash"}
        </button>
      </form>

      <div className="glass-card p-5 space-y-3">
        <h2 className="font-semibold">Amallar jurnali (Audit Log)</h2>
        <div className="max-h-80 overflow-y-auto divide-y divide-white/50 text-xs">
          {logs.map((l) => (
            <div key={l.id} className="py-2 flex justify-between">
              <span>
                <b>{l.user?.fullName || "Tizim"}</b> — {l.action} ({l.entity})
              </span>
              <span className="text-slate-400">{l.createdAt.slice(0, 19).replace("T", " ")}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
