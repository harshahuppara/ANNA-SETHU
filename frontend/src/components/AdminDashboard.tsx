import { useState } from "react";
import {
  AlertTriangle,
  Building2,
  Camera,
  Check,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldCheck,
  Truck,
  X,
} from "lucide-react";
import { api } from "../api";
import type { Delivery, Donation, Incident, Organization } from "../types";
import { ContactActions } from "./ContactActions";

interface AdminDashboardProps {
  donations: Donation[];
  organizations: Organization[];
  deliveries: Delivery[];
  incidents: Incident[];
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
}

export function AdminDashboard({
  donations,
  organizations,
  deliveries,
  incidents,
  onRefresh,
  onToast,
}: AdminDashboardProps) {
  const [tab, setTab] = useState<"safety" | "orgs" | "deliveries" | "incidents">("safety");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [adminAvatar, setAdminAvatar] = useState(
    "https://images.unsplash.com/photo-1560250097-0b93528c311a?w=200&auto=format&fit=crop"
  );

  const handleAdminAvatar = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setAdminAvatar(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const [incReason, setIncReason] = useState("");
  const [incNotes, setIncNotes] = useState("");

  const pendingDonations = donations.filter((d) => d.safety_status === "pending_review");

  const handleReview = async (id: string, approved: boolean) => {
    try {
      await api.reviewDonation(id, approved);
      onToast(
        approved
          ? "Listing approved via demo safety checklist! Now visible to recipients."
          : "Listing rejected."
      );
      await onRefresh();
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : "Review failed");
    }
  };

  const handleLogIncident = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!incReason.trim()) return;
    await api.reportIncident({
      reported_by: "Food Safety Admin (Demo)",
      reason: incReason,
      notes: incNotes,
    });
    setIncReason("");
    setIncNotes("");
    onToast("Incident logged.");
    await onRefresh();
  };

  return (
    <div className="flex flex-col gap-6 lg:flex-row">
      {/* Collapsible Sidebar */}
      <aside
        className={`rounded-2xl border border-slate-200 bg-white p-3 shadow-sm transition-all ${
          sidebarOpen ? "lg:w-60" : "lg:w-16"
        }`}
      >
        <div className="mb-3 flex items-center justify-between px-2">
          {sidebarOpen && (
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Admin Controls
            </span>
          )}
          <button
            onClick={() => setSidebarOpen((v) => !v)}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
            title="Toggle Sidebar"
          >
            {sidebarOpen ? (
              <PanelLeftClose className="h-4 w-4" />
            ) : (
              <PanelLeftOpen className="h-4 w-4" />
            )}
          </button>
        </div>

        <nav className="flex gap-1 lg:flex-col">
          {[
            {
              id: "safety" as const,
              label: `Safety Queue (${pendingDonations.length})`,
              icon: ShieldCheck,
            },
            {
              id: "orgs" as const,
              label: `Organizations (${organizations.length})`,
              icon: Building2,
            },
            {
              id: "deliveries" as const,
              label: `Deliveries (${deliveries.length})`,
              icon: Truck,
            },
            {
              id: "incidents" as const,
              label: `Incidents (${incidents.length})`,
              icon: AlertTriangle,
            },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                  active
                    ? "bg-emerald-50 text-emerald-700"
                    : "text-slate-600 hover:bg-slate-50"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {sidebarOpen && <span>{item.label}</span>}
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Main Content */}
      <div className="flex-1 space-y-4">
        {/* Admin Profile Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center gap-3.5">
            <img
              src={adminAvatar}
              alt="Admin Profile"
              className="h-12 w-12 rounded-full object-cover border-2 border-slate-900 shadow-sm"
            />
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-amber-600">
                Administrator Workspace
              </p>
              <p className="text-sm font-bold text-slate-900">
                Anna Sethu Safety &amp; Operations Admin
              </p>
            </div>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100">
            <Camera className="h-3.5 w-3.5 text-slate-700" />
            Change Photo
            <input
              type="file"
              accept="image/*"
              onChange={handleAdminAvatar}
              className="hidden"
            />
          </label>
        </div>

        {tab === "safety" && (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Demo Food-Safety Review Queue
                </h3>
                <p className="text-xs text-slate-500">
                  Demonstration checklist only — not an official food-safety certification.
                </p>
              </div>
              <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">
                {pendingDonations.length} Pending
              </span>
            </div>

            {pendingDonations.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">
                All submitted donations have been reviewed!
              </div>
            ) : (
              <div className="space-y-3">
                {pendingDonations.map((don) => (
                  <div
                    key={don.id}
                    className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 p-4"
                  >
                    <div className="space-y-1">
                      <p className="font-bold text-slate-900">{don.food_name}</p>
                      <p className="text-xs text-slate-600">
                        {don.donor_name} • {don.total_quantity} portions •{" "}
                        {don.storage_instructions}
                      </p>
                      <div className="flex flex-wrap gap-1.5 pt-1 text-[11px] font-medium text-emerald-700">
                        <span className="rounded bg-emerald-50 px-2 py-0.5">
                          Hygiene Checked
                        </span>
                        <span className="rounded bg-emerald-50 px-2 py-0.5">
                          Storage Temp Verified
                        </span>
                        <span className="rounded bg-emerald-50 px-2 py-0.5">
                          Sealed Packaging
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleReview(don.id, true)}
                        className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                      >
                        <Check className="h-3.5 w-3.5" /> Approve
                      </button>
                      <button
                        onClick={() => handleReview(don.id, false)}
                        className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                      >
                        <X className="h-3.5 w-3.5" /> Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === "orgs" && (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm overflow-x-auto">
            <h3 className="mb-4 text-base font-bold text-slate-900">
              Registered Organizations (Seeded + Live Added)
            </h3>
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-4">Name</th>
                  <th className="py-2 pr-4">Role</th>
                  <th className="py-2 pr-4">Location</th>
                  <th className="py-2 pr-4">Contact</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {organizations.map((org) => (
                  <tr key={org.id}>
                    <td className="py-2.5 pr-4 font-semibold text-slate-900">
                      {org.name}
                    </td>
                    <td className="py-2.5 pr-4">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          org.role === "donor"
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-blue-100 text-blue-700"
                        }`}
                      >
                        {org.role}
                      </span>
                    </td>
                    <td className="py-2.5 pr-4 text-slate-600">
                      {org.address}, {org.city}
                    </td>
                    <td className="py-2.5 pr-4">
                      <ContactActions
                        phone={org.contact_phone}
                        label={org.name}
                        compact
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === "deliveries" && (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-3">
            <h3 className="text-base font-bold text-slate-900">All Deliveries & OTPs</h3>
            {deliveries.map((d) => (
              <div
                key={d.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3 text-xs"
              >
                <div>
                  <p className="font-bold text-slate-900">{d.food_name}</p>
                  <p className="text-slate-600">
                    {d.donor_name} → {d.recipient_name} ({d.quantity_claimed} portions)
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded bg-slate-100 px-2 py-0.5 font-mono font-bold">
                    {d.pickup_otp}
                  </span>
                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-semibold text-emerald-700">
                    {d.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}

        {tab === "incidents" && (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
            <h3 className="text-base font-bold text-slate-900">
              Discrepancy & Incident Log
            </h3>

            <form onSubmit={handleLogIncident} className="grid gap-2 sm:grid-cols-3">
              <input
                required
                value={incReason}
                onChange={(e) => setIncReason(e.target.value)}
                placeholder="Reason (e.g., Delayed pickup)"
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
              <input
                value={incNotes}
                onChange={(e) => setIncNotes(e.target.value)}
                placeholder="Notes..."
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
              <button
                type="submit"
                className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                Log Demo Incident
              </button>
            </form>

            <div className="space-y-2">
              {incidents.map((inc) => (
                <div
                  key={inc.id}
                  className="rounded-xl border border-amber-200 bg-amber-50/50 p-3 text-xs"
                >
                  <p className="font-bold text-slate-900">{inc.reason}</p>
                  <p className="text-slate-600">{inc.notes}</p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    Reported by: {inc.reported_by}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
