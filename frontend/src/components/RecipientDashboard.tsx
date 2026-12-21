import { useEffect, useState } from "react";
import { AlertTriangle, Bike, Camera, CheckCircle2, Clock, Eye, Filter, History, IndianRupee, Megaphone, Navigation, PackageCheck, Share2, Sparkles, Star, Truck, User, X } from "lucide-react";
import { api } from "../api";
import type {
  Delivery,
  Donation,
  FoodCategory,
  Incident,
  Organization,
  TransportMode,
} from "../types";
import { ContactActions } from "./ContactActions";
import { DualMapView } from "./DualMapView";
import { LiveRiderModal } from "./LiveRiderModal";
import { UpiPayModal } from "./UpiPayModal";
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
  incidents: Incident[];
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
  incidents,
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
  const [servedPhotos, setServedPhotos] = useState<Record<string, string>>({});
  const [trackDelivery, setTrackDelivery] = useState<Delivery | null>(null);
  const [payDelivery, setPayDelivery] = useState<Delivery | null>(null);
  const [needVolunteer, setNeedVolunteer] = useState(false);

  const [reportDelivery, setReportDelivery] = useState<Delivery | null>(null);
  const [issueCategory, setIssueCategory] = useState("Spoiled food");
  const [issueDesc, setIssueDesc] = useState("");
  const [issueLocation, setIssueLocation] = useState("");
  const [issuePhotos, setIssuePhotos] = useState<string[]>([]);
  const [reportingIssue, setReportingIssue] = useState(false);

  const [showNeedForm, setShowNeedForm] = useState(false);
  const [needQty, setNeedQty] = useState(35);
  const [needBeneficiaries, setNeedBeneficiaries] = useState(35);
  const [needCat, setNeedCat] = useState<string>("cooked_veg");
  const [needHours, setNeedHours] = useState(3);
  const [needPickupCapable, setNeedPickupCapable] = useState(false);
  const [postingNeed, setPostingNeed] = useState(false);

  const availableDonations = donations.filter(
    (d) =>
      d.safety_status === "approved" &&
      (d.listing_status === "available" || d.listing_status === "partially_claimed") &&
      d.remaining_quantity > 0 &&
      new Date(d.pickup_deadline).getTime() > Date.now() &&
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
  const myReports = incidents.filter(
    (inc) => activeRecipient && inc.recipient_id === activeRecipient.id
  );

  const openReportModal = (del: Delivery) => {
    setReportDelivery(del);
    setIssueCategory("Spoiled food");
    setIssueDesc("");
    setIssueLocation(
      activeRecipient ? `${activeRecipient.address}, ${activeRecipient.city}` : ""
    );
    setIssuePhotos([]);
  };

  const handleIssuePhotos = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    files.slice(0, 4).forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") {
          setIssuePhotos((prev) => [...prev, reader.result as string]);
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const handleSubmitIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportDelivery || !activeRecipient) return;
    setReportingIssue(true);
    try {
      await api.reportIncident({
        delivery_id: reportDelivery.id,
        donation_id: reportDelivery.donation_id,
        recipient_id: activeRecipient.id,
        reported_by: activeRecipient.name,
        reporter_role: "recipient",
        issue_category: issueCategory,
        reason: `${issueCategory}: ${reportDelivery.food_name}`,
        notes: issueDesc.trim(),
        evidence_photos: issuePhotos,
        location_address: issueLocation.trim(),
      });
      onToast("Food issue report submitted to Admin for investigation.");
      setReportDelivery(null);
      await onRefresh();
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : "Could not submit food issue report");
    } finally {
      setReportingIssue(false);
    }
  };
  const activeLiveDelivery = myDeliveries.find(
    (d) =>
      (d.status === "reserved" || d.status === "picked_up") &&
      d.volunteer_lat != null &&
      d.volunteer_lng != null
  );

  const openClaim = (don: Donation) => {
    setSelectedDonation(don);
    const defaultQty = Math.min(30, don.remaining_quantity);
    setClaimQty(defaultQty);
    setBeneficiaries(defaultQty);
    const wantsVol = Boolean(don.need_volunteer);
    setNeedVolunteer(wantsVol);
    setTransportMode(wantsVol ? "volunteer_courier" : "recipient_pickup");
  };

  const handleClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDonation || !activeRecipient) return;
    setClaiming(true);
    const effectiveNeedVol = needVolunteer || Boolean(selectedDonation.need_volunteer);
    const effectiveMode: TransportMode = effectiveNeedVol
      ? "volunteer_courier"
      : transportMode === "volunteer_courier"
      ? "recipient_pickup"
      : transportMode;
    try {
      const del = await api.claimDonation(selectedDonation.id, {
        recipient_id: activeRecipient.id,
        quantity_claimed: Number(claimQty),
        beneficiaries_count: Number(beneficiaries),
        transport_mode: effectiveMode,
        need_volunteer: effectiveNeedVol,
        rider_payer: "recipient",
      });
      onToast(
        `Request sent for ${del.quantity_claimed} ${selectedDonation.quantity_unit || "portions"}! Waiting for ${del.donor_name} to approve.`
      );
      setSelectedDonation(null);
      await onRefresh();
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : "Failed to claim portions");
    } finally {
      setClaiming(false);
    }
  };

  const handleServedPhoto = (delId: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setServedPhotos((prev) => ({ ...prev, [delId]: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handlePostNeed = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRecipient) return;
    setPostingNeed(true);
    try {
      const neededBy = new Date(Date.now() + needHours * 3600 * 1000).toISOString();
      await api.createNeed({
        recipient_id: activeRecipient.id,
        category_preference: needCat === "any" ? null : (needCat as FoodCategory),
        quantity_needed: Number(needQty),
        beneficiaries_count: Number(needBeneficiaries),
        urgency_level: 0.9,
        needed_by: neededBy,
        pickup_capable: needPickupCapable,
      });
      onToast("Meal request posted! Donors can now see your shelter's need.");
      setShowNeedForm(false);
      await onRefresh();
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : "Could not post meal request");
    } finally {
      setPostingNeed(false);
    }
  };

  const handleConfirmDelivery = async (del: Delivery) => {
    const rating = ratings[del.id] ?? 5;
    const note = notes[del.id]?.trim() || "Fresh food received on time. Thank you!";
    const servedPhoto = servedPhotos[del.id];
    try {
      await api.confirmDelivery(del.id, del.quantity_claimed, rating, note, servedPhoto);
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
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <span className="text-base font-extrabold text-slate-900">
                {activeRecipient?.name}
              </span>
              {activeRecipient?.verified ? (
                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                  NGO / Shelter Verified
                </span>
              ) : (
                <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                  Verification Pending
                </span>
              )}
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
            type="button"
            onClick={() => setShowNeedForm((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-blue-700"
          >
            <Megaphone className="h-3.5 w-3.5" />
            {showNeedForm ? "Close Request" : "Post Meal Need"}
          </button>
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

      {/* Post Meal Need Form */}
      {showNeedForm && (
        <form
          onSubmit={handlePostNeed}
          className="rounded-2xl border border-blue-200 bg-white p-5 shadow-sm space-y-4"
        >
          <h3 className="text-sm font-bold text-slate-900">
            Post Your Shelter / Orphanage Meal Request
          </h3>
          <div className="grid gap-3 sm:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Portions Needed
              </label>
              <input
                type="number"
                min={1}
                required
                value={needQty}
                onChange={(e) => setNeedQty(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Beneficiaries
              </label>
              <input
                type="number"
                min={1}
                required
                value={needBeneficiaries}
                onChange={(e) => setNeedBeneficiaries(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Food Preference
              </label>
              <select
                value={needCat}
                onChange={(e) => setNeedCat(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              >
                <option value="cooked_veg">Pure Veg Cooked</option>
                <option value="any">Any Category</option>
                <option value="bakery">Bakery / Bread</option>
                <option value="packaged">Packaged</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Needed Within (Hours)
              </label>
              <input
                type="number"
                min={1}
                max={24}
                required
                value={needHours}
                onChange={(e) => setNeedHours(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={needPickupCapable}
                onChange={(e) => setNeedPickupCapable(e.target.checked)}
                className="rounded text-blue-600"
              />
              We have our own pickup vehicle (uncheck if you need a Volunteer Rider)
            </label>
            <button
              type="submit"
              disabled={postingNeed}
              className="rounded-xl bg-blue-600 px-5 py-2 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {postingNeed ? "Posting..." : "Publish Meal Request"}
            </button>
          </div>
        </form>
      )}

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
                        Phone: {don.contact_phone} •{" "}
                        <span className="text-amber-700">
                          Expires{" "}
                          {new Date(don.pickup_deadline).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                        {dist && (
                          <span className="ml-2 rounded bg-blue-50 px-1.5 py-0.5 font-bold text-blue-700">
                            ~{dist.distanceKm} km away ({dist.travelMins} mins)
                          </span>
                        )}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                      {don.remaining_quantity} / {don.total_quantity}{" "}
                      {don.quantity_unit || "portions"}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                      {don.listing_status === "partially_claimed"
                        ? "Partially Available"
                        : "Available"}
                    </span>
                  </div>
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
                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={`https://wa.me/?text=${encodeURIComponent(
                        `Anna Sethu Surplus Food Alert!\nFood: ${don.food_name} (${don.remaining_quantity} portions)\nDonor: ${don.donor_name}, ${don.donor_address}\nContact: ${don.contact_phone}\nClaim on Anna Sethu: ${window.location.origin}`
                      )}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                      title="Share on WhatsApp"
                    >
                      <Share2 className="h-3.5 w-3.5" />
                      WhatsApp
                    </a>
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
                    ({del.beneficiaries_count} beneficiaries)
                  </p>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-bold uppercase ${
                    del.status === "pending_approval"
                      ? "bg-amber-100 text-amber-800"
                      : del.status === "reserved" || del.status === "completed"
                      ? "bg-emerald-100 text-emerald-800"
                      : del.status === "rejected"
                      ? "bg-rose-100 text-rose-700"
                      : "bg-slate-100 text-slate-700"
                  }`}
                >
                  {del.status === "pending_approval"
                    ? "Pending"
                    : del.status === "reserved"
                    ? "Accepted"
                    : del.status.replace("_", " ")}
                </span>
              </div>

              {(del.status === "reserved" || del.status === "picked_up") &&
                del.dropoff_otp &&
                del.dropoff_otp !== "DR-0000" && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-amber-300 bg-amber-50 px-4 py-3">
                    <div>
                      <p className="text-[11px] font-extrabold uppercase tracking-wider text-amber-800">
                        Volunteer Drop-off OTP
                      </p>
                      <p className="text-xs text-amber-700">
                        Share this code with the Volunteer when food arrives
                      </p>
                    </div>
                    <span className="rounded-xl bg-white px-4 py-2 font-mono text-2xl sm:text-3xl font-extrabold tracking-widest text-amber-900 shadow-sm border border-amber-200">
                      {del.dropoff_otp}
                    </span>
                  </div>
                )}

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                <div className="flex flex-wrap items-center gap-2">
                  <ContactActions
                    phone={del.donor_phone}
                    label={del.donor_name}
                    foodName={del.food_name}
                    compact
                  />
                  {del.transport_mode === "volunteer_courier" &&
                    (del.status === "reserved" ||
                      del.status === "picked_up" ||
                      del.status === "completed") &&
                    (() => {
                      const don = donations.find((d) => d.id === del.donation_id);
                      const foodCost =
                        don?.is_discounted_sale && don.price_inr > 0
                          ? Math.round(don.price_inr * del.quantity_claimed)
                          : 0;
                      const riderFee = Math.round(
                        del.rider_fee_inr && del.rider_fee_inr > 0
                          ? del.rider_fee_inr
                          : 25 + del.est_distance_km * 8
                      );
                      const canPayNow =
                        del.status === "picked_up" || del.status === "completed";
                      return (
                        <>
                          <span className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-700">
                            Food: {foodCost > 0 ? `₹${foodCost}` : "FREE"}
                          </span>
                          <span className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-800">
                            Rider Fee: ₹{riderFee} (Recipient Pays)
                          </span>
                          {del.payment_status === "paid_upi" ||
                          del.payment_status === "paid_cash" ? (
                            <span className="rounded-lg bg-emerald-100 px-2.5 py-1 text-[11px] font-bold text-emerald-800">
                              {del.payment_status === "paid_upi"
                                ? `Confirmed UPI ✓${del.utr_number ? ` (${del.utr_number})` : ""}`
                                : "Confirmed Cash ✓"}
                            </span>
                          ) : del.payment_status === "payer_submitted" ? (
                            <span className="rounded-lg bg-blue-100 px-2.5 py-1 text-[11px] font-bold text-blue-800">
                              Submitted ({del.utr_number || "Paid"}) • Waiting Rider Confirm
                            </span>
                          ) : !canPayNow ? (
                            <span className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-500">
                              Pay ₹{riderFee} after Pickup
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setPayDelivery(del)}
                              className="inline-flex items-center gap-1 rounded-xl bg-amber-500 px-3 py-1 text-xs font-bold text-white hover:bg-amber-600"
                            >
                              <IndianRupee className="h-3.5 w-3.5" />
                              Pay Rider ₹{riderFee} (UPI / QR)
                            </button>
                          )}
                        </>
                      );
                    })()}
                  {del.transport_mode === "volunteer_courier" &&
                    (del.status === "reserved" || del.status === "picked_up") && (
                    <button
                      type="button"
                      onClick={() => setTrackDelivery(del)}
                      className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700 hover:bg-emerald-100"
                    >
                      <Navigation className="h-3.5 w-3.5" />
                      Track Live Rider
                    </button>
                  )}
                </div>
                {del.status === "pending_approval" ? (
                  <p className="w-full rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
                    Waiting for {del.donor_name} to accept or reject your request.
                  </p>
                ) : del.status === "rejected" || del.status === "expired" ? (
                  <p className="w-full rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                    {del.rejection_reason || `Request ${del.status}.`}
                  </p>
                ) : del.status !== "completed" ? (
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
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        value={notes[del.id] || ""}
                        onChange={(e) =>
                          setNotes((prev) => ({ ...prev, [del.id]: e.target.value }))
                        }
                        placeholder="Short thank-you note (optional)..."
                        className="flex-1 min-w-[140px] rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs focus:border-emerald-500 focus:outline-none"
                      />
                      <label className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                        <Camera className="h-3.5 w-3.5 text-emerald-600" />
                        {servedPhotos[del.id] ? "Photo Added" : "Served Photo"}
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => handleServedPhoto(del.id, e)}
                          className="hidden"
                        />
                      </label>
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
                {(del.status === "picked_up" || del.status === "completed") && (
                  <button
                    type="button"
                    onClick={() => openReportModal(del)}
                    className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100"
                  >
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Report Food Issue
                  </button>
                )}
              </div>
            </div>
          ))}

          {/* NGO Food Issue Reports & Admin Status */}
          {myReports.length > 0 && (
            <div className="pt-2 space-y-2.5">
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500">
                My Food Issue Reports ({myReports.length})
              </h3>
              {myReports.map((inc) => (
                <div
                  key={inc.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-2 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-bold text-slate-900">
                        {inc.issue_category || "Food Issue"} • {inc.reason}
                      </p>
                      <p className="text-slate-600">{inc.notes}</p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        Donor: {inc.donor_name || "N/A"} • Listing: {inc.donation_id || "N/A"} •{" "}
                        {new Date(inc.created_at).toLocaleString()}
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase ${
                        inc.complaint_status === "Resolved"
                          ? "bg-emerald-100 text-emerald-800"
                          : inc.complaint_status === "Rejected"
                          ? "bg-rose-100 text-rose-800"
                          : inc.complaint_status === "Under Review"
                          ? "bg-blue-100 text-blue-800"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {inc.complaint_status || "Pending"}
                    </span>
                  </div>
                  {inc.evidence_photos && inc.evidence_photos.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {inc.evidence_photos.map((src, idx) => (
                        <img
                          key={idx}
                          src={src}
                          alt={`Evidence ${idx + 1}`}
                          className="h-14 w-14 rounded-lg object-cover border border-slate-200"
                        />
                      ))}
                    </div>
                  )}
                  {inc.resolution_notes && (
                    <p className="rounded-lg bg-slate-50 px-3 py-1.5 text-[11px] font-medium text-slate-700">
                      Admin Resolution: {inc.resolution_notes}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right Column: Dual Map + Claim Form */}
        <div className="space-y-4 lg:col-span-6">
          <DualMapView
            organizations={allOrgs}
            liveVehicle={
              activeLiveDelivery &&
              activeLiveDelivery.volunteer_lat != null &&
              activeLiveDelivery.volunteer_lng != null
                ? {
                    lat: activeLiveDelivery.volunteer_lat,
                    lng: activeLiveDelivery.volunteer_lng,
                    vehicle:
                      (activeLiveDelivery.volunteer_vehicle as "bike" | "auto" | "van") ||
                      "bike",
                    label: `${activeLiveDelivery.volunteer_name || "Rider"} (On the way)`,
                  }
                : null
            }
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
                  Request Food: {selectedDonation.food_name}
                </h4>
                <span className="text-xs font-semibold text-emerald-700">
                  Max {selectedDonation.remaining_quantity}{" "}
                  {selectedDonation.quantity_unit || "portions"} available
                </span>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Quantity to Request ({selectedDonation.quantity_unit || "portions"})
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
                      onClick={() => {
                        setTransportMode(mode);
                        setNeedVolunteer(mode === "volunteer_courier");
                      }}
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

              <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3 space-y-2">
                <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-900">
                  <input
                    type="checkbox"
                    checked={needVolunteer || Boolean(selectedDonation.need_volunteer)}
                    onChange={(e) => {
                      setNeedVolunteer(e.target.checked);
                      setTransportMode(
                        e.target.checked ? "volunteer_courier" : "recipient_pickup"
                      );
                    }}
                    className="h-4 w-4 rounded border-emerald-400 text-emerald-600 focus:ring-emerald-500"
                  />
                  <Bike className="h-4 w-4 text-emerald-600" />
                  Need Volunteer Rider?
                  {selectedDonation.need_volunteer && (
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                      Requested by Donor
                    </span>
                  )}
                </label>

                {needVolunteer || selectedDonation.need_volunteer ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
                    <span className="font-semibold text-amber-800">
                      Est. Rider Fee:{" "}
                      <strong>
                        ₹
                        {activeRecipient
                          ? Math.round(
                              25 +
                                estimateRoadRoute(
                                  selectedDonation.donor_lat,
                                  selectedDonation.donor_lng,
                                  activeRecipient.latitude,
                                  activeRecipient.longitude
                                ).distanceKm *
                                  8
                            )
                          : 45}
                      </strong>{" "}
                      (₹25 + ₹8/km)
                    </span>
                    <span className="rounded-lg bg-amber-100 px-2.5 py-1 font-bold text-amber-900">
                      Recipient Pays Rider
                    </span>
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-500">
                    Unchecked = Self Pickup / Donor Drop (not sent to Volunteer Board).
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={claiming}
                className="w-full rounded-xl bg-emerald-600 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                {claiming
                  ? "Submitting Request..."
                  : `Send Request (${claimQty} ${selectedDonation.quantity_unit || "portions"})`}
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
      {trackDelivery && (
        <LiveRiderModal
          delivery={
            deliveries.find((d) => d.id === trackDelivery.id) || trackDelivery
          }
          organizations={allOrgs}
          onRefresh={onRefresh}
          onClose={() => setTrackDelivery(null)}
          onToast={onToast}
        />
      )}
      {payDelivery && (
        <UpiPayModal
          delivery={deliveries.find((d) => d.id === payDelivery.id) || payDelivery}
          donation={donations.find((d) => d.id === payDelivery.donation_id)}
          onClose={() => setPayDelivery(null)}
          onRefresh={onRefresh}
          onToast={onToast}
        />
      )}
      {reportDelivery && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg overflow-hidden rounded-3xl bg-white shadow-2xl">
            <div className="flex items-center justify-between bg-rose-700 px-5 py-4 text-white">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-5 w-5" />
                <div>
                  <h3 className="text-sm font-extrabold">Report Food Quality / Quantity Issue</h3>
                  <p className="text-[11px] text-rose-100">
                    {reportDelivery.food_name} • From {reportDelivery.donor_name}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setReportDelivery(null)}
                className="rounded-full p-1.5 text-white/80 hover:bg-white/20"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitIssue} className="space-y-3.5 p-5 text-xs">
              <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-[11px]">
                <div>
                  <span className="text-slate-500">Food Listing ID:</span>{" "}
                  <strong className="font-mono text-slate-800">{reportDelivery.donation_id}</strong>
                </div>
                <div>
                  <span className="text-slate-500">Donor:</span>{" "}
                  <strong className="text-slate-800">{reportDelivery.donor_name}</strong>
                </div>
                <div>
                  <span className="text-slate-500">Accepting NGO:</span>{" "}
                  <strong className="text-slate-800">{reportDelivery.recipient_name}</strong>
                </div>
                <div>
                  <span className="text-slate-500">Report Time:</span>{" "}
                  <strong className="text-slate-800">{new Date().toLocaleTimeString()}</strong>
                </div>
              </div>

              <div>
                <label className="mb-1 block font-bold text-slate-700">Issue Category</label>
                <select
                  value={issueCategory}
                  onChange={(e) => setIssueCategory(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold focus:border-rose-500 focus:outline-none"
                >
                  <option value="Spoiled food">Spoiled food</option>
                  <option value="Bad smell">Bad smell</option>
                  <option value="Incorrect quantity">Incorrect quantity</option>
                  <option value="Damaged packaging">Damaged packaging</option>
                  <option value="Wrong food received">Wrong food received</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block font-bold text-slate-700">Issue Description</label>
                <textarea
                  required
                  rows={3}
                  value={issueDesc}
                  onChange={(e) => setIssueDesc(e.target.value)}
                  placeholder="Describe the issue observed during food inspection..."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-rose-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block font-bold text-slate-700">
                  Current Location / Address
                </label>
                <input
                  required
                  value={issueLocation}
                  onChange={(e) => setIssueLocation(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-rose-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block font-bold text-slate-700">
                  Evidence Photographs (Optional, up to 4)
                </label>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100">
                  <Camera className="h-4 w-4 text-rose-600" />
                  {issuePhotos.length > 0
                    ? `${issuePhotos.length} Photo(s) Attached`
                    : "Upload Food Evidence Photos"}
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handleIssuePhotos}
                    className="hidden"
                  />
                </label>
              </div>

              <button
                type="submit"
                disabled={reportingIssue}
                className="w-full rounded-xl bg-rose-600 py-2.5 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50"
              >
                {reportingIssue ? "Submitting Report..." : "Submit Food Issue Report to Admin"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
