import { useState } from "react";
import { Building2, MapPin, Phone, ShieldCheck, X } from "lucide-react";
import { api } from "../api";
import type { Organization, OrgRole } from "../types";

interface OtpRegisterModalProps {
  open: boolean;
  onClose: () => void;
  onRegistered: (org: Organization) => void;
  onToast: (msg: string) => void;
}

const PRESET_CITIES: Record<string, { lat: number; lng: number }> = {
  Mysuru: { lat: 12.2958, lng: 76.6394 },
  Bengaluru: { lat: 12.9716, lng: 77.5946 },
  Mandya: { lat: 12.5218, lng: 76.8951 },
  Hassan: { lat: 13.0033, lng: 76.1004 },
  Mumbai: { lat: 19.076, lng: 72.8777 },
  Delhi: { lat: 28.6139, lng: 77.209 },
};

export function OtpRegisterModal({
  open,
  onClose,
  onRegistered,
  onToast,
}: OtpRegisterModalProps) {
  const [name, setName] = useState("");
  const [role, setRole] = useState<OrgRole>("donor");
  const [orgType, setOrgType] = useState("hotel");
  const [city, setCity] = useState("Mysuru");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("+91");
  const [pickupCapable, setPickupCapable] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const base = PRESET_CITIES[city] || PRESET_CITIES.Mysuru;
    const lat = Number((base.lat + (Math.random() - 0.5) * 0.03).toFixed(4));
    const lng = Number((base.lng + (Math.random() - 0.5) * 0.03).toFixed(4));

    setLoading(true);
    try {
      const created = await api.registerOrganization({
        name: name.trim(),
        role,
        org_type: orgType,
        address: address.trim() || `${city} Central`,
        city,
        latitude: lat,
        longitude: lng,
        contact_phone: phone.trim(),
        pickup_capable: pickupCapable,
      });
      onRegistered(created);
      onToast(`Saved ${created.name} to database and pinned on map!`);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Registration failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Building2 className="h-5 w-5 text-emerald-600" />
            <h2 className="text-lg font-bold text-slate-900">
              Register Organization
            </h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {error && (
          <div className="mb-3 rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Role
              </label>
              <select
                value={role}
                onChange={(e) => {
                  const r = e.target.value as OrgRole;
                  setRole(r);
                  setOrgType(r === "donor" ? "hotel" : "orphanage");
                }}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              >
                <option value="donor">Food Donor (Hotel/Bakery)</option>
                <option value="recipient">Food Recipient (Orphanage/NGO)</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Organization Type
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
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              Organization / Workspace Name
            </label>
            <input
              required
              placeholder="e.g., Palace View Hotel or Sneha Orphanage"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                City (India)
              </label>
              <select
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              >
                {Object.keys(PRESET_CITIES).map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Phone Number
              </label>
              <div className="relative">
                <Phone className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+919876543210"
                  className="w-full rounded-xl border border-slate-200 py-2 pl-8 pr-3 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              Street / Full Address
            </label>
            <div className="relative">
              <MapPin className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
              <input
                required
                placeholder="e.g., Gokulam 3rd Stage"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full rounded-xl border border-slate-200 py-2 pl-8 pr-3 text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-600">
            <input
              type="checkbox"
              checked={pickupCapable}
              onChange={(e) => setPickupCapable(e.target.checked)}
              className="rounded text-emerald-600"
            />
            Organization has own pickup/delivery vehicle
          </label>

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50"
          >
            <ShieldCheck className="h-4 w-4" />
            {loading ? "Saving..." : "Save Organization to Database"}
          </button>
        </form>
      </div>
    </div>
  );
}
