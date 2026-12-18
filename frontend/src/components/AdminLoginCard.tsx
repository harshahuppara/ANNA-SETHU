import { useState } from "react";
import { KeyRound, Lock, ShieldCheck } from "lucide-react";
import { api } from "../api";

interface AdminLoginCardProps {
  onAuthenticated: () => void;
  onToast: (msg: string) => void;
}

export function AdminLoginCard({ onAuthenticated, onToast }: AdminLoginCardProps) {
  const [passcode, setPasscode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await api.adminLogin(passcode);
      onToast("Admin access granted.");
      onAuthenticated();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Invalid Admin Passcode");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md rounded-3xl border border-slate-200 bg-white p-8 shadow-xl">
      <div className="mb-6 flex items-center gap-3">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-900 text-white shadow-sm">
          <Lock className="h-6 w-6" />
        </span>
        <div>
          <h2 className="text-xl font-extrabold text-slate-900">
            Administrator Sign In
          </h2>
          <p className="text-xs text-slate-500">
            Protected Food-Safety &amp; Verification Console
          </p>
        </div>
      </div>

      {error && (
        <div className="mb-4 rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
            <KeyRound className="h-4 w-4 text-slate-700" /> Admin Passcode
          </label>
          <input
            type="password"
            required
            value={passcode}
            onChange={(e) => setPasscode(e.target.value)}
            placeholder="Enter Admin Passcode"
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-slate-900 focus:outline-none"
          />
          <p className="mt-1.5 text-[11px] text-slate-400">
            Default project passcode: <code className="font-mono font-semibold text-slate-600">ADMIN2026</code>
          </p>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 py-3 text-sm font-bold text-white shadow-sm hover:bg-slate-800 disabled:opacity-50"
        >
          <ShieldCheck className="h-4 w-4" />
          {loading ? "Verifying..." : "Unlock Admin Board"}
        </button>
      </form>
    </div>
  );
}
