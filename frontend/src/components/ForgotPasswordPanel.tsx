import { useState } from "react";
import { ArrowLeft, KeyRound, Lock, Mail, ShieldCheck } from "lucide-react";
import { api } from "../api";
import type { OrgRole } from "../types";

interface ForgotPasswordPanelProps {
  role: OrgRole;
  onBackToLogin: (username?: string) => void;
  onToast: (msg: string) => void;
}

export function ForgotPasswordPanel({
  role,
  onBackToLogin,
  onToast,
}: ForgotPasswordPanelProps) {
  const [email, setEmail] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSendOtp = async () => {
    if (!email.includes("@")) {
      setError("Please enter your registered email address.");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const res = await api.sendEmailOtp(email.trim());
      setOtpSent(true);
      onToast(res.message);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to send OTP";
      setError(msg);
      onToast(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (newPassword.length < 6) {
      setError("New password must be at least 6 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("New password and confirm password do not match.");
      return;
    }
    setLoading(true);
    try {
      const res = await api.resetPassword({
        email: email.trim(),
        otp: otp.trim(),
        new_password: newPassword,
        role,
      });
      onToast(res.message);
      onBackToLogin(res.username || undefined);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Could not reset password";
      setError(msg);
      onToast(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleResetSubmit} className="mt-4 space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm font-bold text-slate-900">
          Reset Password via Email OTP
        </p>
        <button
          type="button"
          onClick={() => onBackToLogin()}
          className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Login
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
          {error}
        </div>
      )}

      <div>
        <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
          <Mail className="h-4 w-4 text-emerald-600" /> Registered Email Address
        </label>
        <div className="flex flex-wrap gap-2">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Enter your registered email"
            className="flex-1 min-w-[180px] rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none"
          />
          <button
            type="button"
            disabled={loading}
            onClick={handleSendOtp}
            className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            {loading ? "Sending..." : otpSent ? "Resend OTP" : "Send Reset OTP"}
          </button>
        </div>
      </div>

      {otpSent && (
        <>
          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <KeyRound className="h-4 w-4 text-emerald-600" /> 6-Digit Email OTP
            </label>
            <input
              required
              value={otp}
              onChange={(e) => setOtp(e.target.value)}
              placeholder="Enter 6-digit OTP from your email"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-mono focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                <Lock className="h-4 w-4 text-emerald-600" /> New Password
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Min 6 characters"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                <Lock className="h-4 w-4 text-emerald-600" /> Confirm Password
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 py-3 text-sm font-bold text-white shadow-sm hover:bg-slate-800 disabled:opacity-50"
          >
            <ShieldCheck className="h-4 w-4" />
            {loading ? "Resetting Password..." : "Reset Password & Back to Login"}
          </button>
        </>
      )}
    </form>
  );
}
