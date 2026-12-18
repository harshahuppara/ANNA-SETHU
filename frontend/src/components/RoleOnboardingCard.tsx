import { useMemo, useState } from "react";
import { Building2, Camera, CheckCircle2, Mail, MapPin, Phone, ShieldCheck, Sparkles, User } from "lucide-react";
import { api } from "../api";
import type { Organization, OrgRole } from "../types";
import { geocodeIndianAddress } from "../utils/geo";

interface RoleOnboardingCardProps {
  role: OrgRole;
  existingOrgs: Organization[];
  onComplete: (org: Organization, isReturning?: boolean) => void;
  onToast: (msg: string) => void;
}

export function RoleOnboardingCard({
  role,
  existingOrgs,
  onComplete,
  onToast,
}: RoleOnboardingCardProps) {
  const [ownerName, setOwnerName] = useState("");
  const [workspaceName, setWorkspaceName] = useState("");
  const [orgType, setOrgType] = useState(role === "donor" ? "hotel" : "orphanage");
  const [phone, setPhone] = useState("+91");
  const [email, setEmail] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpInput, setOtpInput] = useState("");
  const [emailVerified, setEmailVerified] = useState(false);
  const [otpLoading, setOtpLoading] = useState(false);
  const [city, setCity] = useState("");
  const [address, setAddress] = useState("");
  const [licenseId, setLicenseId] = useState("");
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailVerified) {
      onToast("Please verify your email with the 6-digit OTP first.");
      return;
    }
    setSaving(true);
    const { lat, lng } = await geocodeIndianAddress(city, address);

    const displayName = ownerName.trim()
      ? `${workspaceName.trim()} (${ownerName.trim()})`
      : workspaceName.trim();

    try {
      const wasExisting = Boolean(matchedOrg);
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
        license_id: licenseId.trim() || undefined,
        avatar_url: avatarUrl || undefined,
        pickup_capable: true,
      });
      if (wasExisting || existingOrgs.some((o) => o.id === created.id)) {
        onToast(`Welcome back, ${created.name}! Loaded your past history.`);
        onComplete(created, true);
      } else {
        onToast(`Saved "${created.name}" to database!`);
        onComplete(created, false);
      }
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
          <h2 className="text-2xl font-extrabold text-slate-900">
            {role === "donor" ? "Donor" : "Recipient"} Registration &amp; Login
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Enter your name, workspace, phone number, city, and address. Returning with the
            same phone number loads your past history automatically.
          </p>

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
                {role === "donor"
                  ? "FSSAI License Number (For Food-Safety Verification)"
                  : "NGO Darpan / Trust Registration ID (Optional)"}
              </label>
              <input
                value={licenseId}
                onChange={(e) => setLicenseId(e.target.value)}
                placeholder={
                  role === "donor"
                    ? "e.g., 11223344556677 (14-digit FSSAI)"
                    : "e.g., KA/2023/0123456 (NGO Darpan ID)"
                }
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>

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

            <button
              type="submit"
              disabled={saving || !emailVerified}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white shadow-sm hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <ShieldCheck className="h-4 w-4" />
              {saving ? "Saving to Database..." : "Save Details & Enter Workspace"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
