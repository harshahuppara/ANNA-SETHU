import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import {
  BarChart3,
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
import type {
  ActiveView,
  Delivery,
  Donation,
  ImpactAnalytics,
  Incident,
  Language,
  Organization,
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
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [impact, setImpact] = useState<ImpactAnalytics | null>(null);

  // Track whether user has completed/entered their Donor or Recipient details
  const [activeDonor, setActiveDonor] = useState<Organization | null>(null);
  const [activeRecipient, setActiveRecipient] = useState<Organization | null>(null);
  const [donorOnboarded, setDonorOnboarded] = useState(false);
  const [recipientOnboarded, setRecipientOnboarded] = useState(false);
  const [donorReturning, setDonorReturning] = useState(false);
  const [recipientReturning, setRecipientReturning] = useState(false);

  const [registerOpen, setRegisterOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [serverWaking, setServerWaking] = useState(true);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4500);
  }, []);

  const refreshAll = useCallback(async () => {
    try {
      const [orgs, dons, dels, incs, imp] = await Promise.all([
        api.getOrganizations(),
        api.getDonations(),
        api.getDeliveries(),
        api.getIncidents(),
        api.getImpact(),
      ]);
      setOrganizations(orgs);
      setDonations(dons);
      setDeliveries(dels);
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

  const donors = organizations.filter((o) => o.role === "donor");
  const recipients = organizations.filter((o) => o.role === "recipient");
  const t = TRANSLATIONS[lang];

  return (
    <div
      className={`min-h-screen pb-20 md:pb-10 ${
        view === "landing"
          ? "bg-cover bg-center bg-fixed"
          : "bg-slate-50"
      }`}
      style={
        view === "landing"
          ? { backgroundImage: "url('/images/anna-sethu-hero.jpg')" }
          : undefined
      }
    >
      {/* Top Emerald Utility Strip + Language Toggle */}
      <div className="bg-emerald-700 text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-1.5 text-xs">
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <Phone className="h-3 w-3" /> Helpline: +91 98450 11223
            </span>
            <span className="hidden sm:inline text-emerald-100">
              All-India Surplus Food Network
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
            <span className="hidden md:inline font-semibold text-emerald-100">
              Supabase Connected
            </span>
          </div>
        </div>
      </div>

      {/* Main Header + LARGE Top Role Board */}
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 shadow-sm backdrop-blur">
        <div className="mx-auto max-w-7xl px-4 py-3 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <button
              onClick={() => setView("landing")}
              className="flex items-center gap-2.5 text-left"
            >
              <img
                src="/images/anna-sethu-logo.jpg"
                alt="Anna Sethu Logo"
                className="h-11 w-11 rounded-full object-cover border-2 border-emerald-500 shadow-sm"
              />
              <div>
                <span className="text-xl font-extrabold tracking-tight text-slate-900">
                  Anna Sethu
                </span>
                <span className="block text-[10px] font-bold uppercase tracking-wider text-emerald-600">
                  {t.tagline}
                </span>
              </div>
            </button>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setView("landing")}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                  view === "landing"
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                <Home className="h-3.5 w-3.5" />
                Home
              </button>
              <button
                onClick={() => setView("volunteer")}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                  view === "volunteer"
                    ? "bg-emerald-600 text-white"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                <Bike className="h-3.5 w-3.5" />
                {t.volunteerBtn}
              </button>
              <button
                onClick={() => setView("impact")}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                  view === "impact"
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                <BarChart3 className="h-3.5 w-3.5" />
                Impact Analytics
              </button>
              <button
                onClick={() => setRegisterOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-700 hover:bg-emerald-100 transition"
              >
                <Plus className="h-3.5 w-3.5" />
                Register Org
              </button>
            </div>
          </div>

          {/* LARGE TOP ROLE BOARD: Donor | Recipient | Admin */}
          <div className="grid grid-cols-3 gap-3">
            <button
              onClick={() => setView("donor")}
              className={`flex items-center gap-3 rounded-2xl border-2 p-3 text-left transition ${
                view === "donor"
                  ? "border-emerald-600 bg-emerald-600 text-white shadow-md"
                  : "border-slate-200 bg-slate-50 text-slate-800 hover:border-emerald-300 hover:bg-emerald-50/50"
              }`}
            >
              <span
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                  view === "donor" ? "bg-white/20 text-white" : "bg-emerald-100 text-emerald-700"
                }`}
              >
                <Utensils className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-extrabold tracking-tight sm:text-base">
                  {t.donorBoard}
                </p>
                <p
                  className={`truncate text-[11px] ${
                    view === "donor" ? "text-emerald-100" : "text-slate-500"
                  }`}
                >
                  {t.donorSub}
                </p>
              </div>
            </button>

            <button
              onClick={() => setView("recipient")}
              className={`flex items-center gap-3 rounded-2xl border-2 p-3 text-left transition ${
                view === "recipient"
                  ? "border-blue-600 bg-blue-600 text-white shadow-md"
                  : "border-slate-200 bg-slate-50 text-slate-800 hover:border-blue-300 hover:bg-blue-50/50"
              }`}
            >
              <span
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                  view === "recipient" ? "bg-white/20 text-white" : "bg-blue-100 text-blue-700"
                }`}
              >
                <HeartHandshake className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-extrabold tracking-tight sm:text-base">
                  {t.recipientBoard}
                </p>
                <p
                  className={`truncate text-[11px] ${
                    view === "recipient" ? "text-blue-100" : "text-slate-500"
                  }`}
                >
                  {t.recipientSub}
                </p>
              </div>
            </button>

            <button
              onClick={() => setView("admin")}
              className={`flex items-center gap-3 rounded-2xl border-2 p-3 text-left transition ${
                view === "admin"
                  ? "border-slate-900 bg-slate-900 text-white shadow-md"
                  : "border-slate-200 bg-slate-50 text-slate-800 hover:border-slate-400 hover:bg-slate-100"
              }`}
            >
              <span
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                  view === "admin" ? "bg-white/20 text-white" : "bg-amber-100 text-amber-700"
                }`}
              >
                <ShieldCheck className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-extrabold tracking-tight sm:text-base">
                  {t.adminBoard}
                </p>
                <p
                  className={`truncate text-[11px] ${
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
      <main className="mx-auto max-w-7xl px-4 py-6">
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
              onRefresh={refreshAll}
              onToast={showToast}
            />
          ))}

        {view === "admin" && (
          <AdminDashboard
            donations={donations}
            organizations={organizations}
            deliveries={deliveries}
            incidents={incidents}
            onRefresh={refreshAll}
            onToast={showToast}
          />
        )}

        {view === "volunteer" && (
          <VolunteerDashboard
            deliveries={deliveries}
            allOrgs={organizations}
            onRefresh={refreshAll}
            onToast={showToast}
          />
        )}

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
