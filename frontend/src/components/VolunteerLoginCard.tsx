import { useState } from "react";
import {
  Bike,
  CheckCircle2,
  IndianRupee,
  KeyRound,
  Lock,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  User,
} from "lucide-react";
import { api } from "../api";
import { geocodeIndianAddress } from "../utils/geo";
import { ForgotPasswordPanel } from "./ForgotPasswordPanel";
import { LocationPickerMap } from "./LocationPickerMap";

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
  onOpenPolicy?: (tab: "terms" | "privacy") => void;
  onToast: (msg: string) => void;
}

export function VolunteerLoginCard({ onLogin, onOpenPolicy, onToast }: VolunteerLoginCardProps) {
  const [authMode, setAuthMode] = useState<"register" | "login">("register");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [loginUsername, setLoginUsername] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);
  const [showForgot, setShowForgot] = useState(false);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("+91");
  const [city, setCity] = useState("");
  const [address, setAddress] = useState("");
  const [pinnedLat, setPinnedLat] = useState<number | null>(null);
  const [pinnedLng, setPinnedLng] = useState<number | null>(null);
  const [vehicle, setVehicle] = useState<VehicleType>("bike");
  const [upiId, setUpiId] = useState("");
  const [email, setEmail] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpInput, setOtpInput] = useState("");
  const [emailVerified, setEmailVerified] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pendingNotice, setPendingNotice] = useState<string | null>(null);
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

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoggingIn(true);
    try {
      const org = await api.loginOrganization({
        username: loginUsername.trim(),
        password: loginPassword,
        role: "volunteer",
      });
      const v: VehicleType =
        org.org_type === "auto" || org.org_type === "van" ? org.org_type : "bike";
      onToast(`Welcome back, ${org.name}! Here are the food deliveries ready for pickup.`);
      onLogin({
        name: org.representative_name || org.name,
        phone: org.contact_phone,
        email: org.email || "",
        vehicle: v,
        upiId: org.license_id || undefined,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Login failed";
      setLoginError(msg);
      onToast(msg);
    } finally {
      setLoggingIn(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailVerified) {
      onToast("Please verify your email with the 6-digit OTP first.");
      return;
    }
    if (!username.trim() || username.trim().length < 3) {
      onToast("Please create a username (at least 3 characters).");
      return;
    }
    if (password.length < 6) {
      onToast("Password must be at least 6 characters.");
      return;
    }
    if (password !== confirmPassword) {
      onToast("Password and Confirm Password do not match.");
      return;
    }
    if (upiId.trim() && !/^[\w.-]+@[\w.-]+$/.test(upiId.trim())) {
      onToast("Please enter a valid UPI ID (e.g., name@oksbi) or leave it blank.");
      return;
    }
    if (!acceptedTerms) {
      onToast("Please accept the Terms & Conditions and Privacy & Food Safety Policy.");
      return;
    }
    setLoading(true);
    try {
      const { lat, lng } =
        pinnedLat !== null && pinnedLng !== null
          ? { lat: pinnedLat, lng: pinnedLng }
          : await geocodeIndianAddress(
              city.trim() || "India",
              address.trim() || city.trim() || "India"
            );
      const created = await api.registerOrganization({
        name: name.trim(),
        role: "volunteer",
        org_type: vehicle,
        address: address.trim() || city.trim() || "Volunteer Base",
        city: city.trim() || "Local",
        latitude: lat,
        longitude: lng,
        contact_phone: phone.trim(),
        email: email.trim().toLowerCase(),
        representative_name: name.trim(),
        license_id: upiId.trim() || undefined,
        username: username.trim().toLowerCase(),
        password,
        pickup_capable: true,
      });
      setPendingNotice(
        `Volunteer registration submitted for "${created.name}"! Account status: PENDING ADMIN APPROVAL. You can log in once Admin approves.`
      );
      setLoginUsername(username.trim().toLowerCase());
      setAuthMode("login");
      onToast("Volunteer registration submitted! Pending Admin approval.");
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : "Failed to register volunteer");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl overflow-hidden rounded-3xl border border-emerald-100 bg-white p-8 shadow-xl md:p-10">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3.5">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-sm">
            <Bike className="h-6 w-6" />
          </span>
          <div>
            <h2 className="text-2xl font-extrabold text-slate-900">
              Volunteer Rider Registration &amp; Login
            </h2>
            <p className="text-xs text-slate-500">
              {authMode === "login"
                ? "Sign in with your approved Username and Password."
                : "Register, verify your email via OTP, and create your login credentials."}
            </p>
          </div>
        </div>

        <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1 text-xs font-bold">
          <button
            type="button"
            onClick={() => setAuthMode("register")}
            className={`rounded-lg px-3 py-1.5 transition ${
              authMode === "register"
                ? "bg-white text-emerald-700 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            New Registration
          </button>
          <button
            type="button"
            onClick={() => setAuthMode("login")}
            className={`rounded-lg px-3 py-1.5 transition ${
              authMode === "login"
                ? "bg-white text-emerald-700 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Login
          </button>
        </div>
      </div>

      {pendingNotice && (
        <div className="mb-4 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs font-semibold text-amber-900">
          {pendingNotice}
        </div>
      )}

      {authMode === "login" ? (
        showForgot ? (
          <ForgotPasswordPanel
            role="volunteer"
            onBackToLogin={(uname) => {
              if (uname) setLoginUsername(uname);
              setShowForgot(false);
              setLoginError(null);
            }}
            onToast={onToast}
          />
        ) : (
        <form onSubmit={handleLoginSubmit} className="space-y-4">
          {loginError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
              {loginError}
            </div>
          )}

          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <KeyRound className="h-4 w-4 text-emerald-600" /> Username
            </label>
            <input
              required
              value={loginUsername}
              onChange={(e) => setLoginUsername(e.target.value)}
              placeholder="Enter your username"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                <Lock className="h-4 w-4 text-emerald-600" /> Password
              </label>
              <button
                type="button"
                onClick={() => setShowForgot(true)}
                className="text-xs font-semibold text-emerald-700 hover:underline"
              >
                Forgot Password?
              </button>
            </div>
            <input
              type="password"
              required
              value={loginPassword}
              onChange={(e) => setLoginPassword(e.target.value)}
              placeholder="Enter your password"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loggingIn}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50"
          >
            <ShieldCheck className="h-4 w-4" />
            {loggingIn ? "Verifying Account..." : "Login to Volunteer Dashboard"}
          </button>
        </form>
        )
      ) : (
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

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                City / Town
              </label>
              <input
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Enter your city"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                <MapPin className="h-4 w-4 text-emerald-600" /> Area / Address
              </label>
              <input
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Street, Area, Landmark"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          <LocationPickerMap
            city={city}
            address={address}
            lat={pinnedLat}
            lng={pinnedLng}
            onChange={(la, ln) => {
              setPinnedLat(la);
              setPinnedLng(ln);
            }}
            onToast={onToast}
          />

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

          {/* Create Username & Password */}
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                <KeyRound className="h-4 w-4 text-emerald-600" /> Create Username
              </label>
              <input
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Choose a username"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                <Lock className="h-4 w-4 text-emerald-600" /> Create Password
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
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

          <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600 cursor-pointer">
            <input
              type="checkbox"
              checked={acceptedTerms}
              onChange={(e) => setAcceptedTerms(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
            />
            <span>
              I agree to the ANNA SETHU{" "}
              <button
                type="button"
                onClick={() => onOpenPolicy?.("terms")}
                className="font-bold text-emerald-700 underline hover:text-emerald-800"
              >
                Terms &amp; Conditions
              </button>{" "}
              and{" "}
              <button
                type="button"
                onClick={() => onOpenPolicy?.("privacy")}
                className="font-bold text-emerald-700 underline hover:text-emerald-800"
              >
                Privacy &amp; Food Safety Policy
              </button>
              .
            </span>
          </label>

          <button
            type="submit"
            disabled={loading || !emailVerified || !acceptedTerms}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white shadow-sm hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <ShieldCheck className="h-4 w-4" />
            {loading ? "Submitting Registration..." : "Submit Volunteer Registration for Admin Approval"}
          </button>
        </form>
      )}
    </div>
  );
}
