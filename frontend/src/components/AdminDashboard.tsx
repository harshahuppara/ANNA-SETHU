import { useState } from "react";
import {
  AlertTriangle,
  Building2,
  Camera,
  Check,
  FileText,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldCheck,
  Truck,
  X,
} from "lucide-react";
import { api } from "../api";
import type { AccountStatus, Delivery, Donation, Incident, Organization } from "../types";
import { ContactActions } from "./ContactActions";

interface AdminDashboardProps {
  donations: Donation[];
  organizations: Organization[];
  deliveries: Delivery[];
  incidents: Incident[];
  onLogout: () => void;
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
}

export function AdminDashboard({
  donations,
  organizations,
  deliveries,
  incidents,
  onLogout,
  onRefresh,
  onToast,
}: AdminDashboardProps) {
  const [tab, setTab] = useState<"safety" | "orgs" | "deliveries" | "incidents">("safety");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [adminAvatar, setAdminAvatar] = useState("");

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
  const [resolveNotes, setResolveNotes] = useState<Record<string, string>>({});
  const [orgNotes, setOrgNotes] = useState<Record<string, string>>({});
  const [cleaningUp, setCleaningUp] = useState(false);

  const pendingDonations = donations.filter((d) => d.safety_status === "pending_review");
  const pendingOrgsCount = organizations.filter(
    (o) =>
      o.account_status === "PENDING_ADMIN_APPROVAL" ||
      o.account_status === "NEEDS_CORRECTION"
  ).length;

  const handleReviewRegistration = async (orgId: string, status: AccountStatus) => {
    try {
      await api.reviewRegistration(orgId, status, orgNotes[orgId]);
      onToast(`Registration status updated to ${status.replace(/_/g, " ")}.`);
      await onRefresh();
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : "Could not update registration");
    }
  };

  const handleCleanupExpired = async () => {
    setCleaningUp(true);
    try {
      const res = await api.cleanupExpiredDonations();
      onToast(res.message);
      await onRefresh();
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : "Cleanup failed");
    } finally {
      setCleaningUp(false);
    }
  };

  const handleResolveIncident = async (id: string) => {
    const note = (resolveNotes[id] || "").trim() || "Resolved by Food Safety Admin";
    try {
      await api.resolveIncident(id, note);
      onToast("Incident marked as resolved.");
      await onRefresh();
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : "Could not resolve incident");
    }
  };

  const handleReview = async (id: string, approved: boolean) => {
    try {
      await api.reviewDonation(id, approved);
      onToast(
        approved
          ? "Listing approved via safety checklist! Now visible to recipients."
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
      reported_by: "Food Safety Admin",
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
              label: `Organizations (${organizations.length}${
                pendingOrgsCount > 0 ? ` • ${pendingOrgsCount} pending` : ""
              })`,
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
        {/* Admin Profile Header (Larger Profile Space, No Demo Photo) */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-4">
            {adminAvatar ? (
              <img
                src={adminAvatar}
                alt="Admin Profile"
                className="h-20 w-20 rounded-full object-cover border-2 border-slate-900 shadow-sm"
              />
            ) : (
              <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full border-2 border-dashed border-slate-300 bg-slate-50 text-slate-600">
                <ShieldCheck className="h-9 w-9" />
              </div>
            )}
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-amber-600">
                Administrator Workspace
              </p>
              <p className="text-base font-bold text-slate-900">
                Anna Sethu Safety &amp; Operations Admin
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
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
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
            >
              <LogOut className="h-3.5 w-3.5" />
              Lock Admin
            </button>
          </div>
        </div>

        {tab === "safety" && (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Food-Safety Review Queue
                </h3>
                <p className="text-xs text-slate-500">
                  Verify hygiene, temperature, and sealed packaging checks.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleCleanupExpired}
                  disabled={cleaningUp}
                  className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                >
                  {cleaningUp ? "Cleaning..." : "Cleanup Expired / Rejected"}
                </button>
                <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">
                  {pendingDonations.length} Pending
                </span>
              </div>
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
                        {don.donor_name} • {don.total_quantity} {don.quantity_unit || "portions"} •{" "}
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

            {donations.some((d) => d.safety_status !== "pending_review") && (
              <div className="border-t border-slate-100 pt-4 space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Reviewed Food Posts
                </h4>
                {donations
                  .filter((d) => d.safety_status !== "pending_review")
                  .slice(0, 10)
                  .map((don) => (
                    <div
                      key={don.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 px-4 py-2.5 text-xs"
                    >
                      <div>
                        <p className="font-bold text-slate-900">{don.food_name}</p>
                        <p className="text-slate-500">
                          {don.donor_name} • {don.remaining_quantity} / {don.total_quantity}{" "}
                          {don.quantity_unit || "portions"}
                        </p>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-bold ${
                          don.safety_status === "approved"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-rose-100 text-rose-700"
                        }`}
                      >
                        {don.safety_status === "approved" ? (
                          <>
                            <Check className="h-3.5 w-3.5" /> Approved
                          </>
                        ) : (
                          "Rejected"
                        )}
                      </span>
                    </div>
                  ))}
              </div>
            )}
          </div>
        )}

        {tab === "orgs" && (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-bold text-slate-900">
                Organization Registrations &amp; Verification ({organizations.length})
              </h3>
              {pendingOrgsCount > 0 && (
                <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800">
                  {pendingOrgsCount} Pending Review
                </span>
              )}
            </div>

            <div className="space-y-3">
              {organizations.map((org) => {
                const status = org.account_status || (org.verified ? "APPROVED" : "PENDING_ADMIN_APPROVAL");
                return (
                  <div
                    key={org.id}
                    className="rounded-2xl border border-slate-200 p-4 text-xs space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-slate-900">{org.name}</span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                              org.role === "donor"
                                ? "bg-emerald-100 text-emerald-700"
                                : org.role === "volunteer"
                                ? "bg-purple-100 text-purple-700"
                                : "bg-blue-100 text-blue-700"
                            }`}
                          >
                            {org.role} • {org.org_type}
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase ${
                              status === "APPROVED"
                                ? "bg-emerald-100 text-emerald-800"
                                : status === "PENDING_ADMIN_APPROVAL"
                                ? "bg-amber-100 text-amber-800"
                                : status === "NEEDS_CORRECTION"
                                ? "bg-orange-100 text-orange-800"
                                : "bg-rose-100 text-rose-800"
                            }`}
                          >
                            {status.replace(/_/g, " ")}
                          </span>
                        </div>
                        <p className="text-slate-600">
                          {org.representative_name && (
                            <span>Rep: <strong>{org.representative_name}</strong> • </span>
                          )}
                          {org.username && (
                            <span>Username: <strong className="font-mono">{org.username}</strong> • </span>
                          )}
                          {org.address}, {org.city}
                          {org.email && <span> • {org.email}</span>}
                        </p>
                        <div className="flex flex-wrap items-center gap-3 pt-0.5 text-[11px] text-slate-700">
                          {org.legal_structure && (
                            <span>Structure: <strong>{org.legal_structure.toUpperCase()}</strong></span>
                          )}
                          <span>
                            {org.role === "volunteer" ? "UPI ID: " : "Reg ID / FSSAI: "}
                            <strong className="font-mono">{org.license_id || "Not provided"}</strong>
                          </span>
                          {org.darpan_id && (
                            <span>
                              NGO Darpan: <strong className="font-mono">{org.darpan_id}</strong>
                            </span>
                          )}
                          {org.registration_certificate_url && (
                            <a
                              href={org.registration_certificate_url}
                              target="_blank"
                              rel="noreferrer"
                              download={`${org.name}-certificate`}
                              className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2 py-0.5 font-bold text-blue-700 hover:bg-blue-100"
                            >
                              <FileText className="h-3 w-3" />
                              View Registration Certificate
                            </a>
                          )}
                        </div>
                        {org.admin_review_notes && (
                          <p className="rounded-lg bg-slate-50 px-2.5 py-1 text-[11px] text-slate-600">
                            Admin Note: {org.admin_review_notes}
                          </p>
                        )}
                      </div>

                      <ContactActions phone={org.contact_phone} label={org.name} compact />
                    </div>

                    <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2.5">
                      <input
                        value={orgNotes[org.id] ?? ""}
                        onChange={(e) =>
                          setOrgNotes((prev) => ({ ...prev, [org.id]: e.target.value }))
                        }
                        placeholder="Optional review note / correction reason..."
                        className="flex-1 min-w-[180px] rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs focus:border-emerald-500 focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={status === "APPROVED"}
                        onClick={() => handleReviewRegistration(org.id, "APPROVED")}
                        className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                          status === "APPROVED"
                            ? "bg-emerald-100 text-emerald-800 cursor-default"
                            : "bg-emerald-600 text-white hover:bg-emerald-700"
                        }`}
                      >
                        {status === "APPROVED" ? (
                          <>
                            <Check className="h-3.5 w-3.5" /> Approved
                          </>
                        ) : (
                          "Approve"
                        )}
                      </button>
                      <button
                        type="button"
                        disabled={status === "NEEDS_CORRECTION"}
                        onClick={() => handleReviewRegistration(org.id, "NEEDS_CORRECTION")}
                        className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-600 disabled:opacity-60"
                      >
                        {status === "NEEDS_CORRECTION" ? "Corrections Requested" : "Request Corrections"}
                      </button>
                      <button
                        type="button"
                        disabled={status === "REJECTED"}
                        onClick={() => handleReviewRegistration(org.id, "REJECTED")}
                        className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-60"
                      >
                        {status === "REJECTED" ? "Rejected" : "Reject"}
                      </button>
                      <button
                        type="button"
                        disabled={status === "SUSPENDED"}
                        onClick={() => handleReviewRegistration(org.id, "SUSPENDED")}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                      >
                        {status === "SUSPENDED" ? "Suspended" : "Suspend"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {tab === "deliveries" && (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-3">
            <h3 className="text-base font-bold text-slate-900">All Deliveries</h3>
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
                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-semibold text-emerald-700">
                  {d.status}
                </span>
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
                Log Incident
              </button>
            </form>

            <div className="space-y-2">
              {incidents.map((inc) => (
                <div
                  key={inc.id}
                  className={`rounded-xl border p-3 text-xs space-y-2 ${
                    inc.resolved
                      ? "border-emerald-200 bg-emerald-50/50"
                      : "border-amber-200 bg-amber-50/50"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-bold text-slate-900">{inc.reason}</p>
                      <p className="text-slate-600">{inc.notes}</p>
                      <p className="mt-1 text-[11px] text-slate-500">
                        Reported by: {inc.reported_by}
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                        inc.resolved
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {inc.resolved ? "Resolved" : "Open"}
                    </span>
                  </div>
                  {inc.resolved ? (
                    <p className="rounded-lg bg-white/80 px-2.5 py-1.5 text-[11px] font-medium text-emerald-800">
                      Resolution: {inc.resolution_notes}
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-2 pt-1">
                      <input
                        value={resolveNotes[inc.id] || ""}
                        onChange={(e) =>
                          setResolveNotes((prev) => ({
                            ...prev,
                            [inc.id]: e.target.value,
                          }))
                        }
                        placeholder="Resolution note (e.g., Donor contacted & resolved)..."
                        className="flex-1 min-w-[180px] rounded-lg border border-amber-200 bg-white px-2.5 py-1 text-xs focus:border-emerald-500 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleResolveIncident(inc.id)}
                        className="rounded-lg bg-emerald-600 px-3 py-1 text-xs font-bold text-white hover:bg-emerald-700"
                      >
                        Resolve Incident
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
