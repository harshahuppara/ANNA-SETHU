import { useState } from "react";
import { Bike, CheckCircle2, IndianRupee, Mail, Phone, ShieldCheck, User } from "lucide-react";
import { api } from "../api";

export type VehicleType = "bike" | "auto" | "van";

export interface VolunteerProfile {
  name: string;
  phone: string;
  email: string;
  vehicle: VehicleType;
  upiId?: string;
}

interface VolunteerLoginCardProps {
  onLogin: (profile: VolunteerProfile) => void;
  onToast: (msg: string) => void;
}

export function VolunteerLoginCard({ onLogin, onToast }: VolunteerLoginCardProps) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("+91");
  const [vehicle, setVehicle] = useState<VehicleType>("bike");
  const [upiId, setUpiId] = useState("");
  const [email, setEmail] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpInput, setOtpInput] = useState("");
  const [emailVerified, setEmailVerified] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSendOtp = async () => {
    if (!email.includes("@")) {
      onToast("Please enter a valid email address.");
      return;
    }
    setLoading(true);
    try {
      const res = await api.sendEmailOtp(email.trim());
      setOtpSent(true);
      onToast(res.message);
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : "Failed to send Email OTP");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    setLoading(true);
    try {
      await api.verifyEmailOtp(email.trim(), otpInput.trim());
      setEmailVerified(true);
      onToast("Volunteer email verified!");
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : "Invalid OTP");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailVerified) {
      onToast("Please verify your email with the 6-digit OTP first.");
      return;
    }
    onToast(`Welcome, ${name.trim()}! Here are the food deliveries ready for pickup.`);
    onLogin({
      name: name.trim(),
      phone: phone.trim(),
      email: email.trim().toLowerCase(),
      vehicle,
      upiId: upiId.trim() || undefined,
    });
  };

  return (
    <div className="mx-auto max-w-2xl overflow-hidden rounded-3xl border border-emerald-100 bg-white p-8 shadow-xl md:p-10">
      <div className="mb-6 flex items-center gap-3.5">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-sm">
          <Bike className="h-6 w-6" />
        </span>
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900">
            Volunteer Rider Login
          </h2>
          <p className="text-xs text-slate-500">
            Enter your name, phone number, and verify your email to view food deliveries ready for pickup.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <User className="h-4 w-4 text-emerald-600" /> Full Name
            </label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Enter your name"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <Phone className="h-4 w-4 text-emerald-600" /> Phone Number
            </label>
            <input
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+919876543210"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
            <Bike className="h-4 w-4 text-emerald-600" /> Vehicle Type &amp; Capacity
          </label>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                ["bike", "Bike / Scooter (≤30)"],
                ["auto", "Auto / Car (≤80)"],
                ["van", "Delivery Van (100+)"],
              ] as const
            ).map(([v, label]) => (
              <button
                key={v}
                type="button"
                onClick={() => setVehicle(v)}
                className={`rounded-xl border px-3 py-2 text-xs font-bold transition ${
                  vehicle === v
                    ? "border-emerald-600 bg-emerald-50 text-emerald-700"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
            <IndianRupee className="h-4 w-4 text-emerald-600" /> UPI ID for Delivery Payouts (Optional)
          </label>
          <input
            value={upiId}
            onChange={(e) => setUpiId(e.target.value)}
            placeholder="e.g., yourname@oksbi or 9845011223@ybl (leave blank for Cash only)"
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none"
          />
          <p className="mt-1 text-[11px] text-slate-500">
            Donors &amp; Recipients can scan your QR or pay directly to this UPI ID (₹25 + ₹8/km).
          </p>
        </div>

        {/* Email OTP Verification */}
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-2.5">
          <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
            <Mail className="h-4 w-4 text-emerald-600" /> Email Address (OTP Verification)
          </label>
          <div className="flex flex-wrap gap-2">
            <input
              type="email"
              required
              disabled={emailVerified}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email (e.g., name@gmail.com)"
              className="flex-1 min-w-[200px] rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm focus:border-emerald-500 focus:outline-none disabled:bg-slate-100"
            />
            {!emailVerified ? (
              <button
                type="button"
                disabled={loading}
                onClick={handleSendOtp}
                className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                {loading ? "Sending..." : otpSent ? "Resend OTP" : "Send Email OTP"}
              </button>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-xl bg-emerald-100 px-3.5 py-2 text-xs font-bold text-emerald-700">
                <CheckCircle2 className="h-4 w-4" /> Verified
              </span>
            )}
          </div>

          {otpSent && !emailVerified && (
            <div className="flex gap-2 pt-1">
              <input
                value={otpInput}
                onChange={(e) => setOtpInput(e.target.value)}
                placeholder="Enter 6-digit OTP from your email"
                className="flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-mono focus:border-emerald-500 focus:outline-none"
              />
              <button
                type="button"
                disabled={loading}
                onClick={handleVerifyOtp}
                className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                Verify OTP
              </button>
            </div>
          )}
        </div>

        <button
          type="submit"
          disabled={!emailVerified}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white shadow-sm hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <ShieldCheck className="h-4 w-4" />
          Enter Volunteer Dashboard &amp; View Ready Deliveries
        </button>
      </form>
    </div>
  );
}
