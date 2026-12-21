import { FileCheck2, ShieldCheck, X } from "lucide-react";

export type PolicyTab = "terms" | "privacy";

interface LegalPolicyModalProps {
  open: boolean;
  activeTab: PolicyTab;
  onChangeTab: (tab: PolicyTab) => void;
  onClose: () => void;
}

export function LegalPolicyModal({
  open,
  activeTab,
  onChangeTab,
  onClose,
}: LegalPolicyModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 sm:p-4 backdrop-blur-sm">
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-emerald-700 px-5 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 text-emerald-200" />
            <div>
              <h2 className="text-base sm:text-lg font-extrabold tracking-tight">
                ANNA SETHU — Terms &amp; Policies
              </h2>
              <p className="text-[11px] text-emerald-100">
                Surplus Food Redistribution Governance &amp; Safety Standards
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-emerald-100 hover:bg-emerald-600 hover:text-white transition"
            aria-label="Close policy dialog"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-slate-200 bg-slate-50 px-5 pt-3 gap-2">
          <button
            type="button"
            onClick={() => onChangeTab("terms")}
            className={`inline-flex items-center gap-1.5 rounded-t-xl px-4 py-2 text-xs font-bold transition ${
              activeTab === "terms"
                ? "border border-b-0 border-slate-200 bg-white text-emerald-700"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <FileCheck2 className="h-3.5 w-3.5" />
            Terms &amp; Conditions
          </button>
          <button
            type="button"
            onClick={() => onChangeTab("privacy")}
            className={`inline-flex items-center gap-1.5 rounded-t-xl px-4 py-2 text-xs font-bold transition ${
              activeTab === "privacy"
                ? "border border-b-0 border-slate-200 bg-white text-emerald-700"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            Privacy &amp; Food Safety Policy
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto p-5 sm:p-6 space-y-4 text-xs sm:text-sm leading-relaxed text-slate-700">
          {activeTab === "terms" ? (
            <>
              <section className="space-y-1">
                <h3 className="font-bold text-slate-900">1. Platform Role &amp; Eligibility</h3>
                <p>
                  ANNA SETHU is a surplus food coordination platform connecting verified Food Donors,
                  Accepting NGOs/Recipients, and Volunteer Couriers. All new accounts require Email OTP
                  verification and Administrator approval prior to platform access.
                </p>
              </section>
              <section className="space-y-1">
                <h3 className="font-bold text-slate-900">2. Donor Commitments</h3>
                <p>
                  Donors must list accurate food descriptions, quantities, preparation times, storage
                  instructions, and expiry deadlines. Donors retain full control to accept or reject
                  incoming NGO portion requests prior to dispatch.
                </p>
              </section>
              <section className="space-y-1">
                <h3 className="font-bold text-slate-900">3. Accepting NGO Responsibilities</h3>
                <p>
                  Accepting NGOs are responsible for inspecting food quality upon handover and confirming
                  receipt via the 4-digit Delivery OTP. Only the accepting NGO may submit post-delivery
                  food issue reports with evidence photographs.
                </p>
              </section>
              <section className="space-y-1">
                <h3 className="font-bold text-slate-900">4. Volunteer Couriers &amp; Payments</h3>
                <p>
                  Volunteers act strictly as pickup and transport intermediaries and may not submit food
                  quality complaints. Distance-based volunteer payouts become eligible upon verified NGO
                  handover confirmation and remain protected even if a food quality issue is reported
                  afterward. Duplicate payout transactions are strictly prohibited.
                </p>
              </section>
            </>
          ) : (
            <>
              <section className="space-y-1">
                <h3 className="font-bold text-slate-900">1. Data Collection &amp; Security</h3>
                <p>
                  ANNA SETHU collects organization details, verified email addresses, phone numbers,
                  registration IDs, and delivery location coordinates strictly for food rescue
                  coordination. Passwords are stored using PBKDF2-HMAC-SHA256 cryptographic hashing.
                </p>
              </section>
              <section className="space-y-1">
                <h3 className="font-bold text-slate-900">2. Live GPS &amp; Location Usage</h3>
                <p>
                  Volunteer live GPS coordinates are shared only during active deliveries to help Donors
                  and Accepting NGOs track pickup and handover progress. Registration addresses are used
                  to compute verified road distances and route estimates.
                </p>
              </section>
              <section className="space-y-1">
                <h3 className="font-bold text-slate-900">3. Food Hygiene &amp; Auto-Expiry</h3>
                <p>
                  Food listings automatically expire once their donor-specified deadline passes and are
                  removed from active discovery. Food photos and complaint evidence photos are retained
                  for safety auditing and dispute resolution by platform administrators.
                </p>
              </section>
              <section className="space-y-1">
                <h3 className="font-bold text-slate-900">4. Email Notifications</h3>
                <p>
                  By using ANNA SETHU, you consent to receiving transactional emails for OTP verification,
                  food claim confirmations, payment receipts/deductions, and complaint resolutions from
                  Team ANNA SETHU.
                </p>
              </section>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-5 py-3">
          <span className="text-[11px] font-medium text-slate-500">
            Team ANNA SETHU • Surplus Food Rescue Network
          </span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 transition"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
