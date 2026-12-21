import { useMemo, useState } from "react";
import { Building2, Camera, CheckCircle2, FileText, KeyRound, Lock, Mail, MapPin, Phone, ShieldCheck, Sparkles, User } from "lucide-react";
import { api } from "../api";
import type { Organization, OrgRole } from "../types";
import { geocodeIndianAddress } from "../utils/geo";
import { ForgotPasswordPanel } from "./ForgotPasswordPanel";

interface RoleOnboardingCardProps {
  role: OrgRole;
  existingOrgs: Organization[];
  onComplete: (org: Organization, isReturning?: boolean) => void;
  onOpenPolicy?: (tab: "terms" | "privacy") => void;
  onToast: (msg: string) => void;
}

export function RoleOnboardingCard({
  role,
  existingOrgs,
  onComplete,
  onOpenPolicy,
  onToast,
}: RoleOnboardingCardProps) {
  const [authMode, setAuthMode] = useState<"register" | "login">("register");
  const [loginUsername, setLoginUsername] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);
  const [showForgot, setShowForgot] = useState(false);

  const [ownerName, setOwnerName] = useState("");
  const [workspaceName, setWorkspaceName] = useState("");
  const [orgType, setOrgType] = useState(role === "donor" ? "hotel" : "orphanage");
  const [legalStructure, setLegalStructure] = useState("trust");
  const [phone, setPhone] = useState("+91");
  const [email, setEmail] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpInput, setOtpInput] = useState("");
  const [emailVerified, setEmailVerified] = useState(false);
  const [otpLoading, setOtpLoading] = useState(false);
  const [city, setCity] = useState("");
  const [address, setAddress] = useState("");
  const [licenseId, setLicenseId] = useState("");
  const [darpanId, setDarpanId] = useState("");
  const [regCertificateUrl, setRegCertificateUrl] = useState("");
  const [regCertificateName, setRegCertificateName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pendingNotice, setPendingNotice] = useState<string | null>(null);
  const [avatarUrl, setAvatarUrl] = useState("");
  const [saving, setSaving] = useState(false);

  // Live detection of returning user as they type phone, email, or workspace
  const matchedOrg = useMemo(() => {
    const digits = phone.replace(/\D/g, "");
    const phoneTail = digits.length >= 10 ? digits.slice(-10) : "";
    const emailNorm = email.trim().toLowerCase();
    const wsNorm = workspaceName.trim().toLowerCase();

    return (
      existingOrgs.find((org) => {
        const orgDigits = org.contact_phone.replace(/\D/g, "");
        const orgTail = orgDigits.length >= 10 ? orgDigits.slice(-10) : orgDigits;
        const orgEmail = (org.email || "").trim().toLowerCase();
        return (
          (phoneTail.length === 10 && orgTail === phoneTail) ||
          (emailNorm.length >= 5 && orgEmail === emailNorm) ||
          (wsNorm.length >= 4 && org.name.toLowerCase().includes(wsNorm))
        );
      }) || null
    );
  }, [existingOrgs, phone, email, workspaceName]);

  const handleAutoFill = (org: Organization) => {
    setWorkspaceName(org.name);
    setOrgType(org.org_type);
    setCity(org.city);
    setAddress(org.address);
    setPhone(org.contact_phone);
    if (org.email) setEmail(org.email);
    if (org.license_id) setLicenseId(org.license_id);
    if (org.avatar_url) setAvatarUrl(org.avatar_url);
    onToast(`Auto-filled saved credentials for ${org.name}!`);
  };

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setAvatarUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleCertUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setRegCertificateName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setRegCertificateUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const dynamicRegField = useMemo(() => {
    if (role === "donor") {
      return {
        label: "FSSAI License / Registration Number (Where Applicable)",
        placeholder: "e.g., 11223344556677 (14-digit FSSAI)",
      };
    }
    switch (legalStructure) {
      case "trust":
        return {
          label: "Trust Registration Number",
          placeholder: "Enter Trust Registration Number",
        };
      case "society":
        return {
          label: "Society Registration Number",
          placeholder: "Enter Society Registration Number",
        };
      case "section8":
        return {
          label: "CIN (Corporate Identification Number)",
          placeholder: "e.g., U85300KA2020NPL123456",
        };
      case "govt_institution":
        return {
          label: "Government Institution Identification",
          placeholder: "Enter Government Institution ID",
        };
      default:
        return {
          label: "Government Registration ID",
          placeholder: "Enter Government Registration ID",
        };
    }
  }, [role, legalStructure]);

  const handleSendEmailOtp = async () => {
    if (!email.includes("@")) {
      onToast("Please enter a valid email address.");
      return;
    }
    setOtpLoading(true);
    try {
      const res = await api.sendEmailOtp(email.trim());
      setOtpSent(true);
      onToast(res.message);
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : "Failed to send Email OTP");
    } finally {
      setOtpLoading(false);
    }
  };

  const handleVerifyEmailOtp = async () => {
    setOtpLoading(true);
    try {
      await api.verifyEmailOtp(email.trim(), otpInput.trim());
      setEmailVerified(true);
      onToast("Email verified successfully!");
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : "Invalid OTP");
    } finally {
      setOtpLoading(false);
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
        role,
      });
      onToast(`Welcome back, ${org.name}!`);
      onComplete(org, true);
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
    if (!acceptedTerms) {
      onToast("Please accept the Terms & Conditions and Privacy & Food Safety Policy.");
      return;
    }
    setSaving(true);
    const { lat, lng } = await geocodeIndianAddress(city, address);

    const displayName = ownerName.trim()
      ? `${workspaceName.trim()} (${ownerName.trim()})`
      : workspaceName.trim();

    try {
      const created = await api.registerOrganization({
        name: displayName,
        role,
        org_type: orgType,
        address: address.trim(),
        city: city.trim(),
        latitude: lat,
        longitude: lng,
        contact_phone: phone.trim(),
        email: email.trim().toLowerCase(),
        representative_name: ownerName.trim() || undefined,
        legal_structure: role === "recipient" ? legalStructure : undefined,
        license_id: licenseId.trim() || undefined,
        darpan_id: role === "recipient" ? darpanId.trim() || undefined : undefined,
        registration_certificate_url:
          role === "recipient" ? regCertificateUrl || undefined : undefined,
        username: username.trim().toLowerCase(),
        password,
        avatar_url: avatarUrl || undefined,
        pickup_capable: true,
      });
      setPendingNotice(
        `Registration submitted for "${created.name}"! Account status: PENDING ADMIN APPROVAL. You can log in with your username once Admin approves.`
      );
      setLoginUsername(username.trim().toLowerCase());
      setAuthMode("login");
      onToast("Registration submitted! Pending Admin approval.");
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : "Failed to save organization");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl overflow-hidden rounded-3xl border border-emerald-100 bg-white shadow-xl">
      <div className="grid md:grid-cols-12">
        <div className="relative hidden md:col-span-4 md:block">
          <img
            src="/images/buffet-hero.jpg"
            alt="Surplus food trays"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-emerald-950/90 via-emerald-900/40 to-transparent p-7 text-white">
            <span className="inline-block w-fit rounded-full bg-emerald-500/90 px-3 py-1 text-xs font-bold uppercase tracking-wider">
              {role === "donor" ? "Donor Registration" : "Recipient Registration"}
            </span>
            <h3 className="mt-3 text-2xl font-extrabold leading-snug">
              {role === "donor"
                ? "Share or Offer Surplus Food"
                : "Find & Claim Fresh Food"}
            </h3>
            <p className="mt-2 text-xs text-emerald-100">
              Your details are stored directly in the database and pinned on the live map.
            </p>
          </div>
        </div>

        <div className="p-8 md:col-span-8 md:p-10">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-2xl font-extrabold text-slate-900">
              {role === "donor" ? "Donor" : "Recipient"} Registration &amp; Login
            </h2>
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
          <p className="mt-1 text-sm text-slate-500">
            {authMode === "login"
              ? "Sign in with your approved Username and Password."
              : "Register your organization, verify your email via OTP, and create your login credentials."}
          </p>

          {pendingNotice && (
            <div className="mt-4 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs font-semibold text-amber-900">
              {pendingNotice}
            </div>
          )}

          {authMode === "login" ? (
            showForgot ? (
              <ForgotPasswordPanel
                role={role}
                onBackToLogin={(uname) => {
                  if (uname) setLoginUsername(uname);
                  setShowForgot(false);
                  setLoginError(null);
                }}
                onToast={onToast}
              />
            ) : (
            <form onSubmit={handleLoginSubmit} className="mt-6 space-y-4">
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
                {loggingIn ? "Verifying Account..." : "Login to Workspace"}
              </button>
            </form>
            )
          ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {/* Live Welcome Back Suggestion Card when matching credentials are detected */}
            {matchedOrg && (
              <div className="rounded-2xl border-2 border-emerald-500 bg-emerald-50/90 p-4 shadow-sm space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    {matchedOrg.avatar_url ? (
                      <img
                        src={matchedOrg.avatar_url}
                        alt={matchedOrg.name}
                        className="h-12 w-12 rounded-full object-cover border-2 border-emerald-600"
                      />
                    ) : (
                      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-600 text-white">
                        <Sparkles className="h-5 w-5" />
                      </div>
                    )}
                    <div>
                      <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-700">
                        Welcome Back! Saved Account Found
                      </p>
                      <p className="text-sm font-bold text-slate-900">{matchedOrg.name}</p>
                      <p className="text-xs text-slate-600">
                        {matchedOrg.address}, {matchedOrg.city} • {matchedOrg.contact_phone}
                        {matchedOrg.email ? ` • ${matchedOrg.email}` : ""}
                      </p>
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {(!matchedOrg.account_status || matchedOrg.account_status === "APPROVED") &&
                  !matchedOrg.username ? (
                    <button
                      type="button"
                      onClick={() => {
                        onToast(`Welcome back, ${matchedOrg.name}! Showing your past history.`);
                        onComplete(matchedOrg, true);
                      }}
                      className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-700"
                    >
                      Welcome Back — Login &amp; View My History
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        if (matchedOrg.username) setLoginUsername(matchedOrg.username);
                        setAuthMode("login");
                      }}
                      className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-700"
                    >
                      {matchedOrg.account_status === "APPROVED"
                        ? "Sign In With Username & Password"
                        : `Status: ${(matchedOrg.account_status || "PENDING").replace(/_/g, " ")}`}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleAutoFill(matchedOrg)}
                    className="rounded-xl border border-emerald-300 bg-white px-3.5 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                  >
                    Auto-Fill Form
                  </button>
                </div>
              </div>
            )}

            {/* Larger Profile Picture Space (No default/demo image) */}
            <div className="flex flex-wrap items-center gap-5 rounded-2xl border border-slate-200 bg-slate-50 p-4">
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt="Uploaded profile"
                  className="h-20 w-20 shrink-0 rounded-full object-cover border-2 border-emerald-500 shadow-sm"
                />
              ) : (
                <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full border-2 border-dashed border-slate-300 bg-white text-slate-400">
                  <User className="h-9 w-9" />
                </div>
              )}
              <div className="space-y-1.5">
                <p className="text-xs font-bold text-slate-700">
                  Profile Picture (Optional)
                </p>
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 shadow-sm">
                  <Camera className="h-4 w-4 text-emerald-600" />
                  {avatarUrl ? "Change Profile Picture" : "Upload Profile Picture"}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleAvatarUpload}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                  <User className="h-4 w-4 text-emerald-600" /> Your Name
                </label>
                <input
                  required
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  placeholder="Enter your full name"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                  <Building2 className="h-4 w-4 text-emerald-600" /> Workspace / Organization
                </label>
                <input
                  required
                  value={workspaceName}
                  onChange={(e) => setWorkspaceName(e.target.value)}
                  placeholder={role === "donor" ? "e.g., Hotel / Bakery Name" : "e.g., Orphanage / NGO Name"}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Category
                </label>
                <select
                  value={orgType}
                  onChange={(e) => setOrgType(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none"
                >
                  {role === "donor" ? (
                    <>
                      <option value="hotel">Hotel</option>
                      <option value="restaurant">Restaurant</option>
                      <option value="bakery">Bakery</option>
                      <option value="canteen">College Canteen</option>
                      <option value="wedding_hall">Wedding Hall</option>
                    </>
                  ) : (
                    <>
                      <option value="orphanage">Orphanage</option>
                      <option value="ngo">NGO</option>
                      <option value="shelter">Shelter</option>
                      <option value="community_kitchen">Community Kitchen</option>
                    </>
                  )}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  City / Town
                </label>
                <input
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Enter your city (e.g., Shivamogga)"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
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

              <div>
                <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                  <MapPin className="h-4 w-4 text-emerald-600" /> Full Address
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

            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                {dynamicRegField.label}
              </label>
              <input
                value={licenseId}
                onChange={(e) => setLicenseId(e.target.value)}
                placeholder={dynamicRegField.placeholder}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>

            {role === "recipient" && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Legal Structure
                  </label>
                  <select
                    value={legalStructure}
                    onChange={(e) => setLegalStructure(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none"
                  >
                    <option value="trust">Trust</option>
                    <option value="society">Society</option>
                    <option value="section8">Section 8 Company</option>
                    <option value="govt_institution">Government Institution</option>
                    <option value="other">Other</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    NGO Darpan ID (Optional, where applicable)
                  </label>
                  <input
                    value={darpanId}
                    onChange={(e) => setDarpanId(e.target.value)}
                    placeholder="e.g., KA/2023/0123456"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </div>
            )}

            {role === "recipient" && (
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                  <FileText className="h-4 w-4 text-emerald-600" />
                  Registration Certificate Upload
                </label>
                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 shadow-sm">
                    <FileText className="h-4 w-4 text-emerald-600" />
                    {regCertificateUrl ? "Change Certificate" : "Upload Certificate"}
                    <input
                      type="file"
                      accept="image/*,.pdf"
                      onChange={handleCertUpload}
                      className="hidden"
                    />
                  </label>
                  {regCertificateName && (
                    <span className="text-xs font-semibold text-emerald-700">
                      Attached: {regCertificateName}
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* Email OTP Verification */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-2.5">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                <Mail className="h-4 w-4 text-emerald-600" /> Email Address (Free OTP Verification)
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
                    disabled={otpLoading}
                    onClick={handleSendEmailOtp}
                    className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    {otpLoading ? "Sending..." : otpSent ? "Resend OTP" : "Send Email OTP"}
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
                    disabled={otpLoading}
                    onClick={handleVerifyEmailOtp}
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
              disabled={saving || !emailVerified || !acceptedTerms}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white shadow-sm hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <ShieldCheck className="h-4 w-4" />
              {saving ? "Submitting Registration..." : "Submit Registration for Admin Approval"}
            </button>
          </form>
          )}
        </div>
      </div>
    </div>
  );
}
