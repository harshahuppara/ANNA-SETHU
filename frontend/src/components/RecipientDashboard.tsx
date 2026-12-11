import { useEffect, useState } from "react";
import { CheckCircle2, Clock, Eye, Filter, History, PackageCheck, Sparkles, Star, Truck, User } from "lucide-react";
import { api } from "../api";
import type {
  Delivery,
  Donation,
  Organization,
  TransportMode,
} from "../types";
import { ContactActions } from "./ContactActions";
import { DualMapView } from "./DualMapView";
import { FoodDetailModal, formatPrepAgo } from "./FoodDetailModal";
import { estimateRoadRoute } from "../utils/geo";
import { getFoodImage } from "../utils/foodImages";
import { getEffectivePrice, isNonVeg, VegBadge } from "./VegBadge";

interface RecipientDashboardProps {
  recipients: Organization[];
  allOrgs: Organization[];
  activeRecipient: Organization | null;
  onSelectRecipient: (org: Organization) => void;
  onEnterNewDetails: () => void;
  initialTab?: "browse" | "history";
  isReturningUser?: boolean;
  donations: Donation[];
  deliveries: Delivery[];
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
}

export function RecipientDashboard({
  recipients,
  allOrgs,
  activeRecipient,
  onSelectRecipient,
  onEnterNewDetails,
  initialTab = "browse",
  isReturningUser = false,
  donations,
  deliveries,
  onRefresh,
  onToast,
}: RecipientDashboardProps) {
  const [activeTab, setActiveTab] = useState<"browse" | "history">(initialTab);
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [vegOnly, setVegOnly] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedDonation, setSelectedDonation] = useState<Donation | null>(null);
  const [detailModalFood, setDetailModalFood] = useState<Donation | null>(null);
  const [claimQty, setClaimQty] = useState(25);
  const [beneficiaries, setBeneficiaries] = useState(25);
  const [transportMode, setTransportMode] = useState<TransportMode>("recipient_pickup");
  const [claiming, setClaiming] = useState(false);
  const [ratings, setRatings] = useState<Record<string, number>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});

  const availableDonations = donations.filter(
    (d) =>
      d.safety_status === "approved" &&
      (d.listing_status === "available" || d.listing_status === "partially_claimed") &&
      d.remaining_quantity > 0 &&
      (!vegOnly || !isNonVeg(d.category)) &&
      (categoryFilter === "all" || d.category === categoryFilter) &&
      (d.food_name.toLowerCase().includes(search.toLowerCase()) ||
        d.donor_name.toLowerCase().includes(search.toLowerCase()))
  );

  // Automatically highlight the shortest-distance donation on the map when entering Recipient view
  useEffect(() => {
    if (!selectedDonation && availableDonations.length > 0 && activeRecipient) {
      const sorted = [...availableDonations].sort((a, b) => {
        const da = estimateRoadRoute(
          a.donor_lat,
          a.donor_lng,
          activeRecipient.latitude,
          activeRecipient.longitude
        ).distanceKm;
        const db = estimateRoadRoute(
          b.donor_lat,
          b.donor_lng,
          activeRecipient.latitude,
          activeRecipient.longitude
        ).distanceKm;
        return da - db;
      });
      setSelectedDonation(sorted[0]);
    }
  }, [availableDonations, activeRecipient, selectedDonation]);

  const myDeliveries = deliveries.filter(
    (d) => !activeRecipient || d.recipient_id === activeRecipient.id
  );

  const openClaim = (don: Donation) => {
    setSelectedDonation(don);
    const defaultQty = Math.min(30, don.remaining_quantity);
    setClaimQty(defaultQty);
    setBeneficiaries(defaultQty);
  };

  const handleClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDonation || !activeRecipient) return;
    setClaiming(true);
    try {
      const del = await api.claimDonation(selectedDonation.id, {
        recipient_id: activeRecipient.id,
        quantity_claimed: Number(claimQty),
        beneficiaries_count: Number(beneficiaries),
        transport_mode: transportMode,
      });
      onToast(`Reserved ${del.quantity_claimed} portions from ${del.donor_name}!`);
      setSelectedDonation(null);
      await onRefresh();
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : "Failed to claim portions");
    } finally {
      setClaiming(false);
    }
  };

  const handleConfirmDelivery = async (del: Delivery) => {
    const rating = ratings[del.id] ?? 5;
    const note = notes[del.id]?.trim() || "Fresh food received on time. Thank you!";
    try {
      await api.confirmDelivery(del.id, del.quantity_claimed, rating, note);
      onToast(
        `Confirmed ${del.quantity_claimed} portions & sent ${rating}★ rating to ${del.donor_name}!`
      );
      await onRefresh();
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : "Failed to confirm receipt");
    }
  };

  return (
    <div className="space-y-6">
      {isReturningUser && activeRecipient && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-blue-300 bg-blue-50 px-5 py-3.5 text-sm shadow-sm">
          <div className="flex items-center gap-2 text-blue-900">
            <Sparkles className="h-5 w-5 text-blue-600" />
            <span>
              <strong>Welcome back, {activeRecipient.name}!</strong> Showing your saved profile &amp; past claim/purchase history ({myDeliveries.length} records).
            </span>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab("browse")}
            className="rounded-xl bg-blue-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-blue-700"
          >
            Browse Live Food
          </button>
        </div>
      )}

      {/* Header with Larger Profile Space (No Demo Photo) */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-4">
          {activeRecipient?.avatar_url ? (
            <img
              src={activeRecipient.avatar_url}
              alt={activeRecipient.name}
              className="h-20 w-20 shrink-0 rounded-full object-cover border-2 border-blue-500 shadow-sm"
            />
          ) : (
            <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full border-2 border-dashed border-blue-300 bg-blue-50 text-blue-700">
              <User className="h-9 w-9" />
            </div>
          )}
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-600">
              Food Recipient Workspace
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-3">
              <select
                value={activeRecipient?.id || ""}
                onChange={(e) => {
                  const found = recipients.find((r) => r.id === e.target.value);
                  if (found) onSelectRecipient(found);
                }}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-bold text-slate-900 focus:border-emerald-500 focus:outline-none"
              >
                {recipients.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
              {activeRecipient && (
                <span className="text-xs text-slate-500">
                  {activeRecipient.address}, {activeRecipient.city} •{" "}
                  {activeRecipient.contact_phone}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={onEnterNewDetails}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            Enter New Details
          </button>
          <div className="relative">
            <Filter className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search food or hotel..."
              className="rounded-xl border border-slate-200 py-1.5 pl-8 pr-3 text-xs focus:border-emerald-500 focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => setVegOnly((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
              vegOnly
                ? "border-emerald-600 bg-emerald-50 text-emerald-700"
                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            <VegBadge category="cooked_veg" />
            Pure Veg Only
          </button>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700"
          >
            <option value="all">All Categories</option>
            <option value="cooked_veg">Cooked Veg</option>
            <option value="cooked_nonveg">Cooked Non-Veg</option>
            <option value="bakery">Bakery</option>
            <option value="packaged">Packaged</option>
          </select>
        </div>
      </div>

      {/* Browse / History Tabs */}
      <div className="flex gap-2 border-b border-slate-200 pb-2">
        <button
          type="button"
          onClick={() => setActiveTab("browse")}
          className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
            activeTab === "browse"
              ? "bg-blue-600 text-white shadow-sm"
              : "bg-white text-slate-600 hover:bg-slate-100"
          }`}
        >
          Browse &amp; Claim Food ({availableDonations.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("history")}
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
            activeTab === "history"
              ? "bg-blue-600 text-white shadow-sm"
              : "bg-white text-slate-600 hover:bg-slate-100"
          }`}
        >
          <History className="h-3.5 w-3.5" />
          My Claim &amp; Purchase History ({myDeliveries.length})
        </button>
      </div>

      {activeTab === "history" ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
          <h3 className="text-base font-bold text-slate-900">
            Past Claims &amp; Purchases for {activeRecipient?.name}
          </h3>
          {myDeliveries.length === 0 ? (
            <p className="text-xs text-slate-500">
              No past claims or purchases found for this account yet.
            </p>
          ) : (
            <div className="space-y-3">
              {myDeliveries.map((del) => {
                const matchedDon = donations.find((d) => d.id === del.donation_id);
                return (
                  <div
                    key={del.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4"
                  >
                    <div className="flex items-center gap-3">
                      <img
                        src={matchedDon?.image_url || "/images/buffet-hero.jpg"}
                        alt={del.food_name}
                        className="h-14 w-14 rounded-xl object-cover"
                      />
                      <div>
                        <p className="text-sm font-bold text-slate-900">{del.food_name}</p>
                        <p className="text-xs text-slate-600">
                          From: <strong>{del.donor_name}</strong> • {del.quantity_claimed}{" "}
                          portions ({del.beneficiaries_count} beneficiaries)
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {matchedDon?.is_discounted_sale && matchedDon.price_inr > 0
                            ? `Bought at ₹${matchedDon.price_inr}/portion`
                            : "FREE Donation"}{" "}
                          • {new Date(del.created_at).toLocaleString()}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <ContactActions
                        phone={del.donor_phone}
                        label={del.donor_name}
                        foodName={del.food_name}
                        compact
                      />
                      <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold uppercase text-emerald-700">
                        {del.status}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Available Food Feed */}
        <div className="space-y-4 lg:col-span-6">
          <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500">
            Approved Surplus Available ({availableDonations.length})
          </h3>

          {availableDonations.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
              No matching approved food listings right now. Check Admin queue to approve pending items!
            </div>
          ) : (
            availableDonations.map((don) => {
              const dist = activeRecipient
                ? estimateRoadRoute(
                    don.donor_lat,
                    don.donor_lng,
                    activeRecipient.latitude,
                    activeRecipient.longitude
                  )
                : null;
              const pricing = getEffectivePrice(don);
              return (
              <div
                key={don.id}
                onClick={() => {
                  openClaim(don);
                  setDetailModalFood(don);
                }}
                className={`cursor-pointer rounded-2xl border bg-white p-4 shadow-sm transition ${
                  selectedDonation?.id === don.id
                    ? "border-emerald-500 ring-2 ring-emerald-100"
                    : "border-slate-200 hover:border-emerald-300"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <img
                      src={getFoodImage(don)}
                      alt={don.food_name}
                      className="h-16 w-16 shrink-0 rounded-xl object-cover border border-slate-100"
                    />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <VegBadge category={don.category} />
                        <h4 className="font-bold text-slate-900">{don.food_name}</h4>
                        {pricing.autoFreeTriggered ? (
                          <span className="animate-pulse rounded-full bg-rose-600 px-2 py-0.5 text-[11px] font-bold text-white">
                            AUTO-FREE (Final 30m)
                          </span>
                        ) : !pricing.isFree ? (
                          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                            ₹{pricing.effectivePrice}/portion
                          </span>
                        ) : (
                          <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                            FREE
                          </span>
                        )}
                        {pricing.isUrgent && !pricing.autoFreeTriggered && (
                          <span className="animate-pulse rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-rose-700">
                            Urgent (&lt;1h)
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600">
                        {don.donor_name} • {don.donor_address} •{" "}
                        <span className="font-semibold text-amber-700">
                          {formatPrepAgo(don.prep_time)}
                        </span>
                      </p>
                      <p className="mt-1 text-xs font-medium text-slate-700">
                        Phone: {don.contact_phone}
                        {dist && (
                          <span className="ml-2 rounded bg-blue-50 px-1.5 py-0.5 font-bold text-blue-700">
                            ~{dist.distanceKm} km away ({dist.travelMins} mins)
                          </span>
                        )}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                    {don.remaining_quantity} / {don.total_quantity} portions
                  </span>
                </div>

                <div
                  className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3"
                  onClick={(e) => e.stopPropagation()}
                >
                  <ContactActions
                    phone={don.contact_phone}
                    label={don.donor_name}
                    foodName={don.food_name}
                  />
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setDetailModalFood(don)}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      View Photo &amp; Details
                    </button>
                    <button
                      onClick={() => openClaim(don)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      <Clock className="h-3.5 w-3.5" />
                      Claim Portions
                    </button>
                  </div>
                </div>
              </div>
              );
            })
          )}

          {/* My Claimed Deliveries */}
          <h3 className="pt-2 text-sm font-bold uppercase tracking-wider text-slate-500">
            My Claimed Deliveries ({myDeliveries.length})
          </h3>
          {myDeliveries.map((del) => (
            <div
              key={del.id}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-slate-900">{del.food_name}</p>
                  <p className="text-xs text-slate-600">
                    From: <strong>{del.donor_name}</strong> • {del.quantity_claimed}{" "}
                    portions ({del.beneficiaries_count} beneficiaries)
                  </p>
                </div>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold uppercase text-slate-700">
                  {del.status.replace("_", " ")}
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                <ContactActions
                  phone={del.donor_phone}
                  label={del.donor_name}
                  foodName={del.food_name}
                  compact
                />
                {del.status !== "completed" ? (
                  <div className="flex w-full flex-col gap-2 rounded-xl border border-emerald-100 bg-emerald-50/60 p-3 mt-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-700">
                        Rate Food Freshness:
                      </span>
                      <div className="flex items-center gap-1">
                        {[1, 2, 3, 4, 5].map((star) => {
                          const current = ratings[del.id] ?? 5;
                          return (
                            <button
                              key={star}
                              type="button"
                              onClick={() =>
                                setRatings((prev) => ({ ...prev, [del.id]: star }))
                              }
                              className="p-0.5"
                              title={`${star} Stars`}
                            >
                              <Star
                                className={`h-4 w-4 ${
                                  star <= current
                                    ? "fill-amber-400 text-amber-500"
                                    : "text-slate-300"
                                }`}
                              />
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <input
                        value={notes[del.id] || ""}
                        onChange={(e) =>
                          setNotes((prev) => ({ ...prev, [del.id]: e.target.value }))
                        }
                        placeholder="Short thank-you note (optional)..."
                        className="flex-1 min-w-[160px] rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs focus:border-emerald-500 focus:outline-none"
                      />
                      <button
                        onClick={() => handleConfirmDelivery(del)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                      >
                        <PackageCheck className="h-3.5 w-3.5" />
                        Confirm Receipt
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                      <CheckCircle2 className="h-4 w-4" /> Confirmed ({del.portions_confirmed} portions)
                    </span>
                    {del.rating && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                        <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
                        {del.rating}/5
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Right Column: Dual Map + Claim Form */}
        <div className="space-y-4 lg:col-span-6">
          <DualMapView
            organizations={allOrgs}
            selectedOrigin={
              selectedDonation
                ? {
                    lat: selectedDonation.donor_lat,
                    lng: selectedDonation.donor_lng,
                    label: selectedDonation.donor_name,
                  }
                : null
            }
            selectedDestination={
              activeRecipient
                ? {
                    lat: activeRecipient.latitude,
                    lng: activeRecipient.longitude,
                    label: activeRecipient.name,
                  }
                : null
            }
            routeSummary={
              selectedDonation && activeRecipient
                ? estimateRoadRoute(
                    selectedDonation.donor_lat,
                    selectedDonation.donor_lng,
                    activeRecipient.latitude,
                    activeRecipient.longitude
                  )
                : null
            }
          />

          {selectedDonation && (
            <form
              onSubmit={handleClaim}
              className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm space-y-4"
            >
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-slate-900">
                  Claim Portions: {selectedDonation.food_name}
                </h4>
                <span className="text-xs font-semibold text-emerald-700">
                  Max {selectedDonation.remaining_quantity} available
                </span>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Portions to Claim (Partial Allowed)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={selectedDonation.remaining_quantity}
                    value={claimQty}
                    onChange={(e) => setClaimQty(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Number of Beneficiaries
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={beneficiaries}
                    onChange={(e) => setBeneficiaries(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Transport Mode
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      ["recipient_pickup", "Self Pickup"],
                      ["donor_drop", "Donor Drop-off"],
                      ["volunteer_courier", "Volunteer Run"],
                    ] as const
                  ).map(([mode, label]) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setTransportMode(mode)}
                      className={`inline-flex items-center justify-center gap-1 rounded-xl border px-2 py-2 text-xs font-semibold transition ${
                        transportMode === mode
                          ? "border-emerald-600 bg-emerald-50 text-emerald-700"
                          : "border-slate-200 text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      <Truck className="h-3.5 w-3.5" />
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                disabled={claiming}
                className="w-full rounded-xl bg-emerald-600 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                {claiming ? "Reserving..." : `Reserve ${claimQty} Portions`}
              </button>
            </form>
          )}
        </div>
      </div>
      )}
      <FoodDetailModal
        donation={detailModalFood}
        activeRecipient={activeRecipient}
        allOrgs={allOrgs}
        onClose={() => setDetailModalFood(null)}
        onClaimClick={(don) => openClaim(don)}
      />
    </div>
  );
}
