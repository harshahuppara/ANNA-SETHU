import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import {
  BarChart3,
  Bell,
  Bike,
  Globe,
  HeartHandshake,
  Home,
  Phone,
  Plus,
  ShieldCheck,
  Utensils,
} from "lucide-react";
import { api } from "./api";
import { LandingPage } from "./components/LandingPage";
import { OtpRegisterModal } from "./components/OtpRegisterModal";
import { RoleOnboardingCard } from "./components/RoleOnboardingCard";
import { AdminLoginCard } from "./components/AdminLoginCard";
import { LegalPolicyModal, type PolicyTab } from "./components/LegalPolicyModal";
import { VolunteerLoginCard, type VolunteerProfile } from "./components/VolunteerLoginCard";
import type {
  ActiveView,
  Delivery,
  Donation,
  ImpactAnalytics,
  Incident,
  Language,
  Organization,
  RecipientNeed,
} from "./types";
import { TRANSLATIONS } from "./utils/i18n";

const AdminDashboard = lazy(() =>
  import("./components/AdminDashboard").then((m) => ({ default: m.AdminDashboard }))
);
const DonorDashboard = lazy(() =>
  import("./components/DonorDashboard").then((m) => ({ default: m.DonorDashboard }))
);
const ImpactDashboard = lazy(() =>
  import("./components/ImpactDashboard").then((m) => ({ default: m.ImpactDashboard }))
);
const RecipientDashboard = lazy(() =>
  import("./components/RecipientDashboard").then((m) => ({ default: m.RecipientDashboard }))
);
const VolunteerDashboard = lazy(() =>
  import("./components/VolunteerDashboard").then((m) => ({ default: m.VolunteerDashboard }))
);

export function App() {
  const [view, setView] = useState<ActiveView>("landing");
  const [lang, setLang] = useState<Language>("en");
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [donations, setDonations] = useState<Donation[]>([]);
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [needs, setNeeds] = useState<RecipientNeed[]>([]);
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [impact, setImpact] = useState<ImpactAnalytics | null>(null);

  // Track whether user has completed/entered their Donor or Recipient details
  const [activeDonor, setActiveDonor] = useState<Organization | null>(null);
  const [activeRecipient, setActiveRecipient] = useState<Organization | null>(null);
  const [donorOnboarded, setDonorOnboarded] = useState(false);
  const [recipientOnboarded, setRecipientOnboarded] = useState(false);
  const [donorReturning, setDonorReturning] = useState(false);
  const [recipientReturning, setRecipientReturning] = useState(false);
  const [activeVolunteer, setActiveVolunteer] = useState<VolunteerProfile | null>(null);
  const [adminAuthenticated, setAdminAuthenticated] = useState(false);

  const [registerOpen, setRegisterOpen] = useState(false);
  const [policyModalOpen, setPolicyModalOpen] = useState(false);
  const [policyTab, setPolicyTab] = useState<PolicyTab>("terms");
  const [toast, setToast] = useState<string | null>(null);
  const [serverWaking, setServerWaking] = useState(true);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4500);
  }, []);

  const refreshAll = useCallback(async () => {
    try {
      const [orgs, dons, dels, nds, incs, imp] = await Promise.all([
        api.getOrganizations(),
        api.getDonations(),
        api.getDeliveries(),
        api.getNeeds(),
        api.getIncidents(),
        api.getImpact(),
      ]);
      setOrganizations(orgs);
      setDonations(dons);
      setDeliveries(dels);
      setNeeds(nds);
      setIncidents(incs);
      setImpact(imp);
      setServerWaking(false);

      const donorList = orgs.filter((o) => o.role === "donor");
      const recList = orgs.filter((o) => o.role === "recipient");
      setActiveDonor((prev) => prev || donorList[0] || null);
      setActiveRecipient((prev) => prev || recList[0] || null);
    } catch {
      setServerWaking(true);
    }
  }, []);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  // Auto-retry every 4 seconds while Render's free backend is waking up
  useEffect(() => {
    if (!serverWaking) return;
    const timer = setInterval(() => {
      refreshAll();
    }, 4000);
    return () => clearInterval(timer);
  }, [serverWaking, refreshAll]);

  // Live poll every 5s when logged into Donor/Recipient so live Volunteer GPS updates appear on their maps
  useEffect(() => {
    if (serverWaking || (view !== "donor" && view !== "recipient")) return;
    const timer = setInterval(() => {
      refreshAll();
    }, 5000);
    return () => clearInterval(timer);
  }, [serverWaking, view, refreshAll]);

  const donors = organizations.filter((o) => o.role === "donor");
  const recipients = organizations.filter((o) => o.role === "recipient");
  const t = TRANSLATIONS[lang];

  const urgentRiderCount = deliveries.filter(
    (d) => d.transport_mode === "volunteer_courier" && !d.volunteer_name && d.status === "reserved"
  ).length;
  const activeFoodCount = donations.filter(
    (d) =>
      d.safety_status === "approved" &&
      (d.listing_status === "available" || d.listing_status === "partially_claimed") &&
      d.remaining_quantity > 0 &&
      new Date(d.pickup_deadline).getTime() > Date.now()
  ).length;
  const alertCount = urgentRiderCount + activeFoodCount;

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#F8F6F1] pb-20 md:pb-10">
      {/* Top Forest Emerald Utility Strip + Language Toggle */}
      <div className="bg-[#065F46] text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-1.5 text-xs">
          <div className="flex items-center gap-4">
            <span className="font-medium text-emerald-100">
              {t.networkLabel}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <div className="inline-flex items-center gap-1 rounded-full bg-emerald-800/80 p-0.5">
              <Globe className="ml-1.5 h-3 w-3 text-emerald-200" />
              {(
                [
                  ["en", "EN"],
                  ["kn", "ಕನ್ನಡ"],
                  ["hi", "हिंदी"],
                ] as const
              ).map(([code, label]) => (
                <button
                  key={code}
                  onClick={() => setLang(code)}
                  className={`rounded-full px-2 py-0.5 text-[11px] font-bold transition ${
                    lang === code
                      ? "bg-white text-emerald-800"
                      : "text-emerald-100 hover:text-white"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Main Header + LARGE Top Role Board */}
      <header className="md:sticky md:top-0 z-40 border-b border-[#D6CFC7] bg-white/95 shadow-sm backdrop-blur">
        <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8 py-2.5 sm:py-3.5 space-y-2.5 sm:space-y-3">
          <div className="flex flex-col gap-2.5 md:flex-row md:items-center md:justify-between md:gap-4">
            <button
              onClick={() => setView("landing")}
              className="flex items-center gap-3 sm:gap-3.5 text-left group"
            >
              <img
                src="/images/anna-sethu-logo.jpg"
                alt="Anna Sethu Logo"
                className="h-12 w-12 sm:h-14 sm:w-14 lg:h-16 lg:w-16 rounded-full object-cover border-2 border-emerald-500 shadow-md transition-transform group-hover:scale-105"
              />
              <div>
                <span className="text-xl sm:text-2xl lg:text-3xl font-black tracking-tight text-slate-900">
                  ANNA SETHU
                </span>
              </div>
            </button>

            <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
              <button
                onClick={() => setView("landing")}
                className={`shrink-0 inline-flex items-center gap-2 rounded-xl border px-3.5 sm:px-4 py-2 sm:py-2.5 text-xs sm:text-sm font-bold shadow-sm transition ${
                  view === "landing"
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-[#D6CFC7] bg-[#FAF8F5] text-slate-700 hover:border-slate-400 hover:bg-[#EFECE6]"
                }`}
              >
                <Home className="h-4 w-4 sm:h-5 sm:w-5" />
                {t.homeBtn}
              </button>
              <button
                onClick={() => setView("volunteer")}
                className={`shrink-0 inline-flex items-center gap-2 rounded-xl border px-3.5 sm:px-4 py-2 sm:py-2.5 text-xs sm:text-sm font-bold shadow-sm transition ${
                  view === "volunteer"
                    ? "border-[#065F46] bg-[#065F46] text-white"
                    : "border-[#D6CFC7] bg-[#FAF8F5] text-slate-800 hover:border-[#065F46] hover:bg-emerald-50"
                }`}
              >
                <Bike className={`h-4 w-4 sm:h-5 sm:w-5 ${view === "volunteer" ? "text-white" : "text-[#065F46]"}`} />
                {t.volunteerBtn}
              </button>
              <button
                onClick={() =>
                  setView(urgentRiderCount > 0 ? "volunteer" : "recipient")
                }
                title={`${activeFoodCount} active food lots • ${urgentRiderCount} runs needing a rider`}
                className="shrink-0 relative inline-flex items-center gap-2 rounded-xl border border-orange-300 bg-orange-50 px-3.5 sm:px-4 py-2 sm:py-2.5 text-xs sm:text-sm font-bold text-[#9A3412] shadow-sm hover:bg-orange-100 transition"
              >
                <Bell className="h-4 w-4 sm:h-5 sm:w-5 text-[#C2410C]" />
                <span>{t.alertsBtn}</span>
                {alertCount > 0 && (
                  <span className="rounded-full bg-[#C2410C] px-2 py-0.5 text-[11px] font-extrabold text-white">
                    {alertCount}
                  </span>
                )}
              </button>
              <button
                onClick={() => setView("impact")}
                className={`shrink-0 inline-flex items-center gap-2 rounded-xl border px-3.5 sm:px-4 py-2 sm:py-2.5 text-xs sm:text-sm font-bold shadow-sm transition ${
                  view === "impact"
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-[#D6CFC7] bg-[#FAF8F5] text-slate-700 hover:border-slate-400 hover:bg-[#EFECE6]"
                }`}
              >
                <BarChart3 className={`h-4 w-4 sm:h-5 sm:w-5 ${view === "impact" ? "text-white" : "text-emerald-700"}`} />
                {t.impactBtn}
              </button>
            </div>
          </div>

          {/* LARGE TOP ROLE BOARD: Donor | Recipient | Admin */}
          <div className="grid grid-cols-3 gap-1.5 sm:gap-3">
            <button
              onClick={() => setView("donor")}
              className={`flex flex-col sm:flex-row items-center gap-1.5 sm:gap-3 rounded-2xl border-2 p-2 sm:p-3 text-center sm:text-left transition ${
                view === "donor"
                  ? "border-[#065F46] bg-[#065F46] text-white shadow-md"
                  : "border-[#D6CFC7] bg-[#FAF8F5] text-slate-900 hover:border-[#065F46] hover:bg-emerald-50/50"
              }`}
            >
              <span
                className={`flex h-8 w-8 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-xl ${
                  view === "donor" ? "bg-white/20 text-white" : "bg-emerald-100 text-emerald-700"
                }`}
              >
                <Utensils className="h-4 w-4 sm:h-5 sm:w-5" />
              </span>
              <div className="min-w-0 w-full">
                <p className="truncate text-xs font-extrabold tracking-tight sm:text-base">
                  {t.donorBoard}
                </p>
                <p
                  className={`hidden sm:block truncate text-[11px] ${
                    view === "donor" ? "text-emerald-100" : "text-slate-500"
                  }`}
                >
                  {t.donorSub}
                </p>
              </div>
            </button>

            <button
              onClick={() => setView("recipient")}
              className={`flex flex-col sm:flex-row items-center gap-1.5 sm:gap-3 rounded-2xl border-2 p-2 sm:p-3 text-center sm:text-left transition ${
                view === "recipient"
                  ? "border-blue-600 bg-blue-600 text-white shadow-md"
                  : "border-[#D6CFC7] bg-[#FAF8F5] text-slate-800 hover:border-blue-300 hover:bg-blue-50/50"
              }`}
            >
              <span
                className={`flex h-8 w-8 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-xl ${
                  view === "recipient" ? "bg-white/20 text-white" : "bg-blue-100 text-blue-700"
                }`}
              >
                <HeartHandshake className="h-4 w-4 sm:h-5 sm:w-5" />
              </span>
              <div className="min-w-0 w-full">
                <p className="truncate text-xs font-extrabold tracking-tight sm:text-base">
                  {t.recipientBoard}
                </p>
                <p
                  className={`hidden sm:block truncate text-[11px] ${
                    view === "recipient" ? "text-blue-100" : "text-slate-500"
                  }`}
                >
                  {t.recipientSub}
                </p>
              </div>
            </button>

            <button
              onClick={() => setView("admin")}
              className={`flex flex-col sm:flex-row items-center gap-1.5 sm:gap-3 rounded-2xl border-2 p-2 sm:p-3 text-center sm:text-left transition ${
                view === "admin"
                  ? "border-slate-900 bg-slate-900 text-white shadow-md"
                  : "border-[#D6CFC7] bg-[#FAF8F5] text-slate-800 hover:border-[#B1A79C] hover:bg-[#EFECE6]"
              }`}
            >
              <span
                className={`flex h-8 w-8 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-xl ${
                  view === "admin" ? "bg-white/20 text-white" : "bg-amber-100 text-amber-700"
                }`}
              >
                <ShieldCheck className="h-4 w-4 sm:h-5 sm:w-5" />
              </span>
              <div className="min-w-0 w-full">
                <p className="truncate text-xs font-extrabold tracking-tight sm:text-base">
                  {t.adminBoard}
                </p>
                <p
                  className={`hidden sm:block truncate text-[11px] ${
                    view === "admin" ? "text-slate-300" : "text-slate-500"
                  }`}
                >
                  {t.adminSub}
                </p>
              </div>
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8 py-4 sm:py-6">
        {serverWaking && (
          <div className="mb-4 flex items-center gap-3 rounded-2xl border border-emerald-200 bg-white/95 px-4 py-3 text-xs font-semibold text-emerald-800 shadow-md backdrop-blur">
            <img
              src="/images/anna-sethu-logo.jpg"
              alt="Connecting"
              className="h-8 w-8 animate-pulse rounded-full object-cover border border-emerald-400"
            />
            <div>
              <p className="font-bold">Connecting to Anna Sethu server...</p>
              <p className="text-[11px] font-medium text-emerald-600">
                Waking up free cloud hosting (takes ~20s on first visit). Retrying automatically...
              </p>
            </div>
          </div>
        )}

        <Suspense
          fallback={
            <div className="flex items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-white p-10 text-sm font-semibold text-slate-600 shadow-sm">
              <img
                src="/images/anna-sethu-logo.jpg"
                alt="Loading"
                className="h-8 w-8 animate-pulse rounded-full object-cover"
              />
              Loading workspace...
            </div>
          }
        >

        {view === "landing" && (
          <LandingPage
            donations={donations}
            allOrgs={organizations}
            activeRecipient={activeRecipient}
            impact={impact}
            lang={lang}
            onNavigate={setView}
            onOpenRegister={() => setRegisterOpen(true)}
          />
        )}

        {view === "donor" &&
          (!donorOnboarded ? (
            <RoleOnboardingCard
              role="donor"
              existingOrgs={donors}
              onComplete={(org, isReturning = false) => {
                setActiveDonor(org);
                setDonorReturning(isReturning);
                setDonorOnboarded(true);
                refreshAll();
              }}
              onOpenPolicy={(tab) => {
                setPolicyTab(tab);
                setPolicyModalOpen(true);
              }}
              onToast={showToast}
            />
          ) : (
            <DonorDashboard
              donors={donors}
              allOrgs={organizations}
              activeDonor={activeDonor}
              onSelectDonor={setActiveDonor}
              onEnterNewDetails={() => setDonorOnboarded(false)}
              initialTab={donorReturning ? "history" : "workspace"}
              isReturningUser={donorReturning}
              donations={donations}
              deliveries={deliveries}
              needs={needs}
              onRefresh={refreshAll}
              onToast={showToast}
            />
          ))}

        {view === "recipient" &&
          (!recipientOnboarded ? (
            <RoleOnboardingCard
              role="recipient"
              existingOrgs={recipients}
              onComplete={(org, isReturning = false) => {
                setActiveRecipient(org);
                setRecipientReturning(isReturning);
                setRecipientOnboarded(true);
                refreshAll();
              }}
              onOpenPolicy={(tab) => {
                setPolicyTab(tab);
                setPolicyModalOpen(true);
              }}
              onToast={showToast}
            />
          ) : (
            <RecipientDashboard
              recipients={recipients}
              allOrgs={organizations}
              activeRecipient={activeRecipient}
              onSelectRecipient={setActiveRecipient}
              onEnterNewDetails={() => setRecipientOnboarded(false)}
              initialTab={recipientReturning ? "history" : "browse"}
              isReturningUser={recipientReturning}
              donations={donations}
              deliveries={deliveries}
              incidents={incidents}
              onRefresh={refreshAll}
              onToast={showToast}
            />
          ))}

        {view === "admin" &&
          (!adminAuthenticated ? (
            <AdminLoginCard
              onAuthenticated={() => setAdminAuthenticated(true)}
              onToast={showToast}
            />
          ) : (
            <AdminDashboard
              donations={donations}
              organizations={organizations}
              deliveries={deliveries}
              incidents={incidents}
              onLogout={() => {
                setAdminAuthenticated(false);
                showToast("Admin session locked.");
              }}
              onRefresh={refreshAll}
              onToast={showToast}
            />
          ))}

        {view === "volunteer" &&
          (!activeVolunteer ? (
            <VolunteerLoginCard
              onLogin={(profile) => {
                setActiveVolunteer(profile);
                refreshAll();
              }}
              onOpenPolicy={(tab) => {
                setPolicyTab(tab);
                setPolicyModalOpen(true);
              }}
              onToast={showToast}
            />
          ) : (
            <VolunteerDashboard
              volunteer={activeVolunteer}
              onSwitchVolunteer={() => setActiveVolunteer(null)}
              deliveries={deliveries}
              donations={donations}
              allOrgs={organizations}
              onRefresh={refreshAll}
              onToast={showToast}
            />
          ))}

        {view === "impact" && <ImpactDashboard impact={impact} />}
        </Suspense>
      </main>

      {/* Registration Modal */}
      <OtpRegisterModal
        open={registerOpen}
        onClose={() => setRegisterOpen(false)}
        onRegistered={(org) => {
          refreshAll();
          if (org.role === "donor") {
            setActiveDonor(org);
            setDonorOnboarded(true);
          } else {
            setActiveRecipient(org);
            setRecipientOnboarded(true);
          }
        }}
        onToast={showToast}
      />

      {/* Footer */}
      <footer className="mt-10 border-t border-[#D6CFC7] bg-[#FAF8F5]">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 py-5 text-xs text-slate-500 sm:flex-row sm:px-6 lg:px-8">
          <p className="font-medium text-slate-600">
            © {new Date().getFullYear()} <span className="font-bold text-slate-900">ANNA SETHU</span> — Surplus Food Redistribution Network
          </p>
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => {
                setPolicyTab("terms");
                setPolicyModalOpen(true);
              }}
              className="font-semibold text-emerald-700 hover:underline"
            >
              Terms &amp; Conditions
            </button>
            <button
              type="button"
              onClick={() => {
                setPolicyTab("privacy");
                setPolicyModalOpen(true);
              }}
              className="font-semibold text-emerald-700 hover:underline"
            >
              Privacy &amp; Food Safety Policy
            </button>
          </div>
        </div>
      </footer>

      <LegalPolicyModal
        open={policyModalOpen}
        activeTab={policyTab}
        onChangeTab={setPolicyTab}
        onClose={() => setPolicyModalOpen(false)}
      />

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-6 right-4 z-50 rounded-xl bg-slate-900 px-4 py-3 text-xs font-semibold text-white shadow-xl">
          {toast}
        </div>
      )}
    </div>
  );
}

export default App;
