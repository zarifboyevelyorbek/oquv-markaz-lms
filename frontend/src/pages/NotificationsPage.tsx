import React, { useEffect, useState } from "react";
import { apiFetch } from "../api/client";

interface NotificationItem {
  id: number;
  recipientName: string;
  recipientPhone: string;
  channel: string;
  type: string;
  text: string;
  status: string;
  error: string | null;
  createdAt: string;
}

export function NotificationsPage() {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [text, setText] = useState("");

  const load = () => {
    apiFetch<NotificationItem[]>("/notifications").then(setItems);
  };

  useEffect(() => {
    load();
  }, []);

  const broadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch("/notifications/broadcast", {
      method: "POST",
      body: JSON.stringify({ text }),
    });
    setText("");
    load();
  };

  const retry = async (id: number) => {
    await apiFetch(`/notifications/${id}/retry`, { method: "POST" });
    load();
  };

  return (
    <div className="space-y-6">
      <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight">Xabarnomalar</h1>

      <form onSubmit={broadcast} className="glass-card p-4 flex gap-3">
        <input
          required
          placeholder="Barcha ota-onalarga e'lon matni..."
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="flex-1 px-3 py-2 glass-input text-sm"
        />
        <button className="px-4 py-2 bg-gradient-to-r from-indigo-600 to-violet-600 text-white rounded-xl shadow-sm text-sm">
          Yuborish
        </button>
      </form>

      <div className="glass-card overflow-x-auto">
        <table className="w-full min-w-[580px] text-sm text-left">
          <thead className="bg-white/40 text-slate-700">
            <tr>
              <th className="p-3">Qabul qiluvchi</th>
              <th className="p-3">Kanal</th>
              <th className="p-3">Matn</th>
              <th className="p-3">Holat</th>
              <th className="p-3">Amal</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/50">
            {items.map((n) => (
              <tr key={n.id}>
                <td className="p-3">
                  <div className="font-medium">{n.recipientName}</div>
                  <div className="text-xs text-slate-400">{n.recipientPhone}</div>
                </td>
                <td className="p-3">{n.channel}</td>
                <td className="p-3 max-w-md">{n.text}</td>
                <td className="p-3">
                  <span
                    className={`px-2 py-0.5 rounded text-xs ${
                      n.status === "SENT"
                        ? "bg-emerald-50 text-emerald-700"
                        : n.status === "FAILED"
                          ? "bg-rose-50 text-rose-700"
                          : "bg-amber-50 text-amber-700"
                    }`}
                  >
                    {n.status}
                  </span>
                  {n.error && <div className="text-xs text-rose-500 mt-1">{n.error}</div>}
                </td>
                <td className="p-3">
                  {n.status === "FAILED" && (
                    <button
                      onClick={() => retry(n.id)}
                      className="px-2.5 py-1 bg-slate-100 rounded text-xs"
                    >
                      Qayta urinish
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
