import { useState } from "react";
import { Building2, Camera, MapPin, Phone, ShieldCheck, User } from "lucide-react";
import { api } from "../api";
import type { Organization, OrgRole } from "../types";
import { CITY_COORDS, resolveIndianLocation } from "../utils/geo";

interface RoleOnboardingCardProps {
  role: OrgRole;
  existingOrgs: Organization[];
  onComplete: (org: Organization) => void;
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
  const [city, setCity] = useState("Mysuru");
  const [address, setAddress] = useState("");
  const [avatarUrl, setAvatarUrl] = useState(
    role === "donor"
      ? "https://images.unsplash.com/photo-1577219491135-ce391730fb2c?w=200&auto=format&fit=crop"
      : "https://images.unsplash.com/photo-1531206715517-5c0ba140b2b8?w=200&auto=format&fit=crop"
  );
  const [saving, setSaving] = useState(false);

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setAvatarUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const { lat, lng } = resolveIndianLocation(city, address);

    const displayName = ownerName.trim()
      ? `${workspaceName.trim()} (${ownerName.trim()})`
      : workspaceName.trim();

    try {
      const created = await api.registerOrganization({
        name: displayName,
        role,
        org_type: orgType,
        address: address.trim(),
        city,
        latitude: lat,
        longitude: lng,
        contact_phone: phone.trim(),
        avatar_url: avatarUrl,
        pickup_capable: true,
      });
      onToast(`Saved "${created.name}" to database!`);
      onComplete(created);
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : "Failed to save organization");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl overflow-hidden rounded-3xl border border-emerald-100 bg-white shadow-lg">
      <div className="grid md:grid-cols-12">
        <div className="relative hidden md:col-span-5 md:block">
          <img
            src="/images/buffet-hero.jpg"
            alt="Surplus food trays"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-emerald-950/90 via-emerald-900/40 to-transparent p-6 text-white">
            <span className="inline-block w-fit rounded-full bg-emerald-500/90 px-3 py-1 text-[11px] font-bold uppercase tracking-wider">
              {role === "donor" ? "Donor Login & Register" : "Recipient Login & Register"}
            </span>
            <h3 className="mt-2 text-xl font-extrabold leading-snug">
              {role === "donor"
                ? "Share or Offer Surplus Food"
                : "Find & Claim Fresh Food"}
            </h3>
            <p className="mt-1 text-xs text-emerald-100">
              Your details are stored directly in the Supabase database and pinned on the map.
            </p>
          </div>
        </div>

        <div className="p-6 md:col-span-7 md:p-8">
          <h2 className="text-xl font-extrabold text-slate-900">
            Enter Your {role === "donor" ? "Donor" : "Recipient"} Details
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Save your details to the database. Returning with the same phone number loads your past history automatically!
          </p>

          <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
            {/* Profile Picture Picker */}
            <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-2.5">
              <img
                src={avatarUrl}
                alt="Profile preview"
                className="h-12 w-12 rounded-full object-cover border-2 border-emerald-500"
              />
              <div className="flex-1">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 border border-slate-200 hover:bg-slate-100">
                  <Camera className="h-3.5 w-3.5 text-emerald-600" />
                  Upload Profile Picture
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleAvatarUpload}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-slate-700">
                  <User className="h-3.5 w-3.5 text-emerald-600" /> Your Name
                </label>
                <input
                  required
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  placeholder="e.g., Ramesh Kumar"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-slate-700">
                  <Building2 className="h-3.5 w-3.5 text-emerald-600" /> Workspace / Org
                </label>
                <input
                  required
                  value={workspaceName}
                  onChange={(e) => setWorkspaceName(e.target.value)}
                  placeholder={role === "donor" ? "e.g., Royal Palace Hotel" : "e.g., Hope Orphanage"}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Category
                </label>
                <select
                  value={orgType}
                  onChange={(e) => setOrgType(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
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
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  City
                </label>
                <select
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                >
                  {Object.keys(CITY_COORDS).map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-slate-700">
                <Phone className="h-3.5 w-3.5 text-emerald-600" /> Phone Number
              </label>
              <input
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+919876543210"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-slate-700">
                <MapPin className="h-3.5 w-3.5 text-emerald-600" /> Full Address
              </label>
              <input
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="e.g., 42 Sayyaji Rao Road, Near KR Circle"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50"
            >
              <ShieldCheck className="h-4 w-4" />
              {saving ? "Saving to Database..." : "Save Details & Enter Workspace"}
            </button>
          </form>

          {existingOrgs.length > 0 && (
            <div className="mt-4 border-t border-slate-100 pt-3">
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Or quick-enter with an existing profile
              </p>
              <div className="flex flex-wrap gap-1.5">
                {existingOrgs.slice(0, 3).map((org) => (
                  <button
                    key={org.id}
                    type="button"
                    onClick={() => onComplete(org)}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-emerald-400 hover:bg-emerald-50"
                  >
                    {org.name}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
