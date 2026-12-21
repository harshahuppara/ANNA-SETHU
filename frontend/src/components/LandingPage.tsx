import { useState } from "react";
import { ArrowRight, Clock, HeartHandshake, Leaf, MapPin, Phone, ShieldCheck, Sparkles, Utensils } from "lucide-react";
import type { ActiveView, Donation, ImpactAnalytics, Language, Organization } from "../types";
import { TRANSLATIONS } from "../utils/i18n";
import { getFoodImage } from "../utils/foodImages";
import { FoodDetailModal, formatPrepAgo } from "./FoodDetailModal";
import { getEffectivePrice, VegBadge } from "./VegBadge";

interface LandingPageProps {
  donations: Donation[];
  allOrgs: Organization[];
  activeRecipient: Organization | null;
  impact: ImpactAnalytics | null;
  lang: Language;
  onNavigate: (view: ActiveView) => void;
  onOpenRegister: () => void;
}

export function LandingPage({
  donations,
  allOrgs,
  activeRecipient,
  impact,
  lang,
  onNavigate,
  onOpenRegister,
}: LandingPageProps) {
  const [selectedFood, setSelectedFood] = useState<Donation | null>(null);
  const t = TRANSLATIONS[lang];

  const liveMeals = donations.filter(
    (d) =>
      d.safety_status === "approved" &&
      (d.listing_status === "available" || d.listing_status === "partially_claimed") &&
      d.remaining_quantity > 0 &&
      new Date(d.pickup_deadline).getTime() > Date.now()
  );

  return (
    <div className="space-y-8">
      {/* Clean Solid White Split Hero */}
      <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="grid items-center lg:grid-cols-12">
          <div className="space-y-5 bg-white p-5 sm:p-8 lg:p-10 lg:col-span-5">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1 text-xs font-bold text-emerald-700">
              <MapPin className="h-3.5 w-3.5" />
              {t.heroBadge}
            </div>

            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-slate-900 leading-[1.15]">
              {t.heroTitle1}{" "}
              <span className="text-emerald-600">{t.heroTitle2}</span>
            </h1>

            <p className="text-sm leading-relaxed text-slate-600 sm:text-base">
              {t.heroDesc}
            </p>

            <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2.5 sm:gap-3 pt-1">
              <button
                onClick={() => onNavigate("donor")}
                className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-full bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-emerald-700 transition"
              >
                <Utensils className="h-4 w-4" />
                {t.donateFood}
                <ArrowRight className="h-4 w-4" />
              </button>

              <button
                onClick={() => onNavigate("recipient")}
                className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-full border-2 border-emerald-600 bg-white px-5 py-2.5 text-sm font-bold text-emerald-700 hover:bg-emerald-50 transition"
              >
                <HeartHandshake className="h-4 w-4" />
                {t.findFood}
              </button>

              <button
                onClick={() => onNavigate("impact")}
                className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100 transition"
              >
                <Leaf className="h-4 w-4 text-emerald-600" />
                {t.exploreImpact}
              </button>
            </div>
          </div>

          <div className="flex flex-col bg-amber-50/40 p-4 lg:col-span-7 lg:p-6">
            <div className="overflow-hidden rounded-2xl border border-amber-100 shadow-sm">
              <img
                src="/images/anna-sethu-hero.jpg"
                alt="Anna Sethu — Connecting surplus food donors with orphanages and shelters"
                className="w-full h-auto object-cover"
              />
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-100 bg-white px-4 py-2.5 text-xs shadow-sm">
              <span className="inline-flex items-center gap-1.5 font-bold text-emerald-700">
                <Sparkles className="h-3.5 w-3.5" />
                94% Live Match • Chamundi Hall → Asha Kirana Orphanage
              </span>
              <span className="inline-flex items-center gap-1 font-semibold text-slate-600">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                35 Portions • ~2.3 km • Verified Match
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Live Uploaded Surplus Meals Showcase (Solid White Card) */}
      <section className="rounded-3xl border border-slate-200 bg-white p-4 sm:p-6 shadow-sm">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">
              {t.liveMealsTitle} ({liveMeals.length})
            </h2>
            <p className="text-xs text-slate-500">
              Click any meal to view the uploaded photo, prep time, price, and donor phone number
            </p>
          </div>
          <button
            onClick={onOpenRegister}
            className="rounded-full border border-emerald-200 bg-emerald-50 px-4 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-100"
          >
            + Add Your Hotel / Orphanage
          </button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {liveMeals.map((don) => {
            const pricing = getEffectivePrice(don);
            return (
              <div
                key={don.id}
                onClick={() => setSelectedFood(don)}
                className="group cursor-pointer overflow-hidden rounded-2xl border border-slate-200 bg-slate-50/50 transition hover:border-emerald-400 hover:shadow-md"
              >
                <div className="relative h-36 overflow-hidden">
                  <img
                    src={getFoodImage(don)}
                    alt={don.food_name}
                    className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                  />
                  <div className="absolute left-2.5 top-2.5 flex gap-1.5">
                    {pricing.autoFreeTriggered ? (
                      <span className="animate-pulse rounded-full bg-rose-600 px-2.5 py-0.5 text-[11px] font-bold text-white shadow">
                        AUTO-FREE
                      </span>
                    ) : !pricing.isFree ? (
                      <span className="rounded-full bg-amber-500 px-2.5 py-0.5 text-[11px] font-bold text-white shadow">
                        ₹{pricing.effectivePrice}/portion
                      </span>
                    ) : (
                      <span className="rounded-full bg-emerald-600 px-2.5 py-0.5 text-[11px] font-bold text-white shadow">
                        FREE
                      </span>
                    )}
                    {pricing.isUrgent && (
                      <span className="rounded-full bg-rose-600 px-2 py-0.5 text-[11px] font-bold text-white shadow">
                        Urgent
                      </span>
                    )}
                  </div>
                </div>
                <div className="p-3.5 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-block rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                      {don.remaining_quantity} Portions Left
                    </span>
                    <VegBadge category={don.category} />
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 line-clamp-1">
                    {don.food_name}
                  </h3>
                  <p className="text-xs text-slate-500 line-clamp-1">{don.donor_name}</p>
                  <div className="flex items-center justify-between pt-1 text-[11px] text-slate-500">
                    <span className="inline-flex items-center gap-1 text-amber-700 font-medium">
                      <Clock className="h-3 w-3" /> {formatPrepAgo(don.prep_time)}
                    </span>
                    <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                      <Phone className="h-3 w-3" /> View
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* KPI Strip (Solid White Cards) */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold text-slate-500">Portions Listed</p>
          <p className="mt-1 text-3xl font-extrabold text-slate-900">
            {impact?.total_portions_listed ?? 295}
          </p>
          <p className="mt-1 text-xs font-medium text-emerald-700">Across partner kitchens</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold text-slate-500">Confirmed Delivered</p>
          <p className="mt-1 text-3xl font-extrabold text-emerald-600">
            {impact?.total_portions_delivered ?? 50}
          </p>
          <p className="mt-1 text-xs font-medium text-slate-500">Counted after recipient receipt</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold text-slate-500">Est. CO₂e Prevented</p>
          <p className="mt-1 text-3xl font-extrabold text-slate-900">
            {impact?.co2_prevented_kg ?? 45} kg
          </p>
          <p className="mt-1 text-xs font-medium text-slate-500">~0.9 kg CO₂e per portion</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold text-slate-500">Active Available Lots</p>
          <p className="mt-1 text-3xl font-extrabold text-slate-900">
            {liveMeals.length}
          </p>
          <p className="mt-1 text-xs font-medium text-emerald-700">Ready for immediate pickup</p>
        </div>
      </section>

      <FoodDetailModal
        donation={selectedFood}
        activeRecipient={activeRecipient}
        allOrgs={allOrgs}
        onClose={() => setSelectedFood(null)}
        onClaimClick={() => onNavigate("recipient")}
      />
    </div>
  );
}
