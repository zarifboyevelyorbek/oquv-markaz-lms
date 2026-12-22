import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import AppDownloadsCard from "../components/AppDownloadsCard";
import { useAuth } from "../context/AuthContext";

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [loginName, setLoginName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await login(loginName, password);
      navigate("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Kirishda xatolik");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 gap-5">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm glass-strong rounded-2xl p-7 space-y-5"
      >
        <div className="text-center space-y-1">
          <div className="mx-auto flex size-11 items-center justify-center rounded-2xl bg-[var(--color-accent)] font-display text-xl font-bold text-white shadow-md">
            O
          </div>
          <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-ink pt-1">
            O'quv Markaz
          </h1>
          <p className="text-sm text-ink-soft">Tizimga kirish</p>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-700 text-sm">
            {error}
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wide mb-1.5">
            Login
          </label>
          <input
            type="text"
            required
            value={loginName}
            onChange={(e) => setLoginName(e.target.value)}
            className="w-full px-3.5 py-2.5 glass-input text-sm"
            placeholder="director / admin / teacher1"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wide mb-1.5">
            Parol
          </label>
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full px-3.5 py-2.5 glass-input text-sm"
            placeholder="••••••"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="btn btn-primary w-full"
        >
          {loading ? "Kirilmoqda..." : "Kirish"}
        </button>
      </form>

      <div className="w-full max-w-2xl">
        <AppDownloadsCard />
      </div>
    </div>
  );
}
