import { useState } from "react";
import {
  Award,
  Camera,
  Clock,
  History,
  ImagePlus,
  IndianRupee,
  Plus,
  PlusCircle,
  Sparkles,
  Star,
  Tag,
  Trash2,
  User,
  Users,
} from "lucide-react";
import { api } from "../api";
import type {
  Delivery,
  Donation,
  FoodCategory,
  MatchRecommendation,
  Organization,
} from "../types";
import { downloadFoodHeroCertificate } from "../utils/certificate";
import { getFoodImage } from "../utils/foodImages";
import { ContactActions, ShareAlertButton } from "./ContactActions";
import { DualMapView } from "./DualMapView";
import { formatPrepAgo } from "./FoodDetailModal";
import { VegBadge } from "./VegBadge";
import { estimateRoadRoute } from "../utils/geo";

interface DonorDashboardProps {
  donors: Organization[];
  allOrgs: Organization[];
  activeDonor: Organization | null;
  onSelectDonor: (org: Organization) => void;
  onEnterNewDetails: () => void;
  initialTab?: "workspace" | "history";
  isReturningUser?: boolean;
  donations: Donation[];
  deliveries: Delivery[];
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
}

function getCountdown(deadlineIso: string) {
  const diffMs = new Date(deadlineIso).getTime() - Date.now();
  if (diffMs <= 0) return "Expired";
  const mins = Math.floor(diffMs / 60000);
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  return hrs > 0 ? `${hrs}h ${remMins}m left` : `${remMins}m left`;
}

export function DonorDashboard({
  donors,
  allOrgs,
  activeDonor,
  onSelectDonor,
  onEnterNewDetails,
  initialTab = "workspace",
  isReturningUser = false,
  donations,
  deliveries,
  onRefresh,
  onToast,
}: DonorDashboardProps) {
  const [activeTab, setActiveTab] = useState<"workspace" | "history">(initialTab);
  const [showForm, setShowForm] = useState(true);
  const [foodRows, setFoodRows] = useState<
    {
      foodName: string;
      category: FoodCategory;
      quantity: number;
      hoursSincePrep: number;
      hoursValid: number;
      isDiscountedSale: boolean;
      priceInr: number;
    }[]
  >([
    {
      foodName: "",
      category: "cooked_veg",
      quantity: 40,
      hoursSincePrep: 1,
      hoursValid: 4,
      isDiscountedSale: false,
      priceInr: 25,
    },
  ]);
  const [storage, setStorage] = useState("Keep covered above 65°C in clean containers");
  const [allergens, setAllergens] = useState("Pure Veg (May contain Dairy)");
  const [imageUrl, setImageUrl] = useState("");
  const [imageName, setImageName] = useState("");
  const [aiHint, setAiHint] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [selectedDonation, setSelectedDonation] = useState<Donation | null>(null);
  const [matches, setMatches] = useState<MatchRecommendation[]>([]);
  const [selectedMatch, setSelectedMatch] = useState<MatchRecommendation | null>(null);

  const myDonations = donations.filter((d) => !activeDonor || d.donor_id === activeDonor.id);
  const myDeliveries = deliveries.filter((d) => !activeDonor || d.donor_id === activeDonor.id);

  // Find nearest recipient so the map always shows a shortest-route preview
  const nearestRecipient =
    activeDonor && allOrgs.some((o) => o.role === "recipient")
      ? [...allOrgs.filter((o) => o.role === "recipient")].sort(
          (a, b) =>
            estimateRoadRoute(activeDonor.latitude, activeDonor.longitude, a.latitude, a.longitude)
              .distanceKm -
            estimateRoadRoute(activeDonor.latitude, activeDonor.longitude, b.latitude, b.longitude)
              .distanceKm
        )[0]
      : null;

  const mapDest = selectedMatch
    ? {
        lat: selectedMatch.recipient_lat,
        lng: selectedMatch.recipient_lng,
        label: selectedMatch.recipient_name,
      }
    : nearestRecipient
    ? {
        lat: nearestRecipient.latitude,
        lng: nearestRecipient.longitude,
        label: nearestRecipient.name,
      }
    : null;

  const mapRouteSummary = selectedMatch
    ? {
        distanceKm: selectedMatch.est_road_distance_km,
        travelMins: selectedMatch.est_travel_minutes,
        fuelCostInr: selectedMatch.est_fuel_cost_inr,
      }
    : activeDonor && nearestRecipient
    ? estimateRoadRoute(
        activeDonor.latitude,
        activeDonor.longitude,
        nearestRecipient.latitude,
        nearestRecipient.longitude
      )
    : null;

  const updateRow = (
    idx: number,
    patch: Partial<(typeof foodRows)[number]>
  ) => {
    setFoodRows((prev) => prev.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  };

  const addFoodRow = () => {
    setFoodRows((prev) => [
      ...prev,
      {
        foodName: "",
        category: "cooked_veg",
        quantity: 25,
        hoursSincePrep: 1,
        hoursValid: 4,
        isDiscountedSale: false,
        priceInr: 20,
      },
    ]);
  };

  const removeFoodRow = (idx: number) => {
    if (foodRows.length <= 1) return;
    setFoodRows((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleAiAssist = async (imgBase64?: string, imgName?: string) => {
    try {
      const res = await api.aiAssistDonation(
        aiHint || foodRows[0]?.foodName || "veg meal trays",
        imgName || imageName || undefined,
        imgBase64 || (imageUrl.startsWith("data:") ? imageUrl : undefined)
      );
      updateRow(0, {
        foodName: res.suggested_food_name,
        category: res.suggested_category,
        quantity: res.suggested_portions,
      });
      setStorage(res.suggested_storage);
      setAllergens(res.suggested_allergens || "Check with kitchen");
      onToast(`Smart Scanner (${res.source}) filled food details!`);
    } catch {
      onToast("AI Scanner unavailable; please fill manually.");
    }
  };

  const handleImageFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setImageUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDonor) return;
    const validRows = foodRows.filter((r) => r.foodName.trim().length > 0);
    if (validRows.length === 0) {
      onToast("Please enter at least one food item in the list.");
      return;
    }
    setSubmitting(true);
    try {
      for (const row of validRows) {
        const deadline = new Date(Date.now() + row.hoursValid * 3600 * 1000).toISOString();
        await api.createDonation({
          donor_id: activeDonor.id,
          food_name: row.foodName.trim(),
          category: row.category,
          total_quantity: Number(row.quantity),
          hours_since_prep: Number(row.hoursSincePrep),
          pickup_deadline: deadline,
          storage_instructions: storage,
          image_url: imageUrl || undefined,
          contact_phone: activeDonor.contact_phone,
          is_discounted_sale: row.isDiscountedSale,
          price_inr: row.isDiscountedSale ? Number(row.priceInr) : 0,
          allergens,
        });
      }
      onToast(`${validRows.length} food item(s) published! Now live on Home Page & Recipient Board.`);
      setFoodRows([
        {
          foodName: "",
          category: "cooked_veg",
          quantity: 40,
          hoursSincePrep: 1,
          hoursValid: 4,
          isDiscountedSale: false,
          priceInr: 25,
        },
      ]);
      setImageUrl("");
      setImageName("");
      setShowForm(false);
      await onRefresh();
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : "Failed to create listing");
    } finally {
      setSubmitting(false);
    }
  };

  const handleLoadMatches = async (don: Donation) => {
    setSelectedDonation(don);
    try {
      const res = await api.getMatches(don.id);
      setMatches(res);
      setSelectedMatch(res[0] || null);
    } catch {
      setMatches([]);
      setSelectedMatch(null);
    }
  };

  const handleVerifyPickup = async (deliveryId: string, code: string) => {
    try {
      await api.verifyPickupOtp(deliveryId, code);
      onToast("Pickup confirmed! Food is in transit.");
      await onRefresh();
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : "Could not confirm pickup");
    }
  };

  const handleCancel = async (id: string) => {
    await api.cancelDonation(id);
    onToast("Donation cancelled.");
    await onRefresh();
  };

  return (
    <div className="space-y-6">
      {isReturningUser && activeDonor && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-300 bg-emerald-50 px-5 py-3.5 text-sm shadow-sm">
          <div className="flex items-center gap-2 text-emerald-900">
            <Sparkles className="h-5 w-5 text-emerald-600" />
            <span>
              <strong>Welcome back, {activeDonor.name}!</strong> Showing your saved profile &amp; past donation history ({myDonations.length} donations, {myDeliveries.length} handovers).
            </span>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab("workspace")}
            className="rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
          >
            + Donate New Food
          </button>
        </div>
      )}

      {/* Header with Larger Profile Space (No Demo Photo) */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-4">
          {activeDonor?.avatar_url ? (
            <img
              src={activeDonor.avatar_url}
              alt={activeDonor.name}
              className="h-20 w-20 shrink-0 rounded-full object-cover border-2 border-emerald-500 shadow-sm"
            />
          ) : (
            <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full border-2 border-dashed border-emerald-300 bg-emerald-50 text-emerald-700">
              <User className="h-9 w-9" />
            </div>
          )}
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600">
              Food Donor Workspace
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-3">
              <select
                value={activeDonor?.id || ""}
                onChange={(e) => {
                  const found = donors.find((d) => d.id === e.target.value);
                  if (found) onSelectDonor(found);
                }}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-bold text-slate-900 focus:border-emerald-500 focus:outline-none"
              >
                {donors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
              {activeDonor && (
                <span className="inline-flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span>
                    {activeDonor.address}, {activeDonor.city} • {activeDonor.contact_phone}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 font-bold text-amber-800">
                    <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
                    Trust {(activeDonor.reliability_score * 5).toFixed(1)}/5.0
                  </span>
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => {
              const totalPortions = myDonations.reduce((acc, d) => acc + d.total_quantity, 0);
              downloadFoodHeroCertificate({
                donorName: activeDonor?.name || "Anna Sethu Partner",
                portionsRescued: Math.max(25, totalPortions),
                co2SavedKg: Number((Math.max(25, totalPortions) * 0.9).toFixed(1)),
              });
              onToast("Downloaded your Food Hero Impact Certificate!");
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-800 hover:bg-amber-100"
          >
            <Award className="h-4 w-4 text-amber-600" />
            Download Impact Certificate
          </button>
          <button
            onClick={onEnterNewDetails}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            Enter New Details
          </button>
          <button
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 transition"
          >
            <PlusCircle className="h-4 w-4" />
            {showForm ? "Close Form" : "Donate Surplus Food"}
          </button>
        </div>
      </div>

      {/* Workspace / History Tabs */}
      <div className="flex gap-2 border-b border-slate-200 pb-2">
        <button
          type="button"
          onClick={() => setActiveTab("workspace")}
          className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
            activeTab === "workspace"
              ? "bg-emerald-600 text-white shadow-sm"
              : "bg-white text-slate-600 hover:bg-slate-100"
          }`}
        >
          Active Workspace ({myDonations.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("history")}
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
            activeTab === "history"
              ? "bg-emerald-600 text-white shadow-sm"
              : "bg-white text-slate-600 hover:bg-slate-100"
          }`}
        >
          <History className="h-3.5 w-3.5" />
          Donation History ({myDonations.length + myDeliveries.length})
        </button>
      </div>

      {activeTab === "history" ? (
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
            <h3 className="text-base font-bold text-slate-900">
              Past &amp; Current Donations by {activeDonor?.name}
            </h3>
            {myDonations.length === 0 ? (
              <p className="text-xs text-slate-500">No donations recorded yet for this account.</p>
            ) : (
              <div className="space-y-3">
                {myDonations.map((don) => (
                  <div
                    key={don.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3.5"
                  >
                    <div className="flex items-center gap-3">
                      <img
                        src={don.image_url || "/images/buffet-hero.jpg"}
                        alt={don.food_name}
                        className="h-12 w-12 rounded-xl object-cover"
                      />
                      <div>
                        <div className="flex items-center gap-2">
                          <VegBadge category={don.category} />
                          <p className="text-sm font-bold text-slate-900">{don.food_name}</p>
                        </div>
                        <p className="text-xs text-slate-500">
                          {don.total_quantity} portions total • {don.remaining_quantity} remaining •{" "}
                          {don.is_discounted_sale && don.price_inr > 0
                            ? `Sold at ₹${don.price_inr}/portion`
                            : "FREE Donation"}
                        </p>
                      </div>
                    </div>
                    <div className="text-right text-xs">
                      <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-bold text-emerald-700">
                        {don.listing_status.replace("_", " ")}
                      </span>
                      <p className="mt-1 text-[11px] text-slate-400">
                        {new Date(don.created_at).toLocaleString()}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
            <h3 className="text-base font-bold text-slate-900">
              Handover &amp; Buyer History ({myDeliveries.length})
            </h3>
            {myDeliveries.length === 0 ? (
              <p className="text-xs text-slate-500">No pickups or handovers recorded yet.</p>
            ) : (
              <div className="space-y-2.5">
                {myDeliveries.map((del) => (
                  <div
                    key={del.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3 text-xs"
                  >
                    <div>
                      <p className="font-bold text-slate-900">{del.food_name}</p>
                      <p className="text-slate-600">
                        Taken by: <strong>{del.recipient_name}</strong> • {del.quantity_claimed}{" "}
                        portions
                      </p>
                      {del.rating && (
                        <p className="mt-1 inline-flex items-center gap-1.5 rounded-lg bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800">
                          <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
                          {del.rating}/5 Freshness
                          {del.gratitude_note ? ` — "${del.gratitude_note}"` : ""}
                        </p>
                      )}
                    </div>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-semibold uppercase text-slate-700">
                      {del.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
      <>
      {/* Create Donation Form */}
      {showForm && (
        <form
          onSubmit={handleCreate}
          className="rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <h3 className="text-base font-bold text-slate-900">
              Create Surplus Food Listing
            </h3>
            <div className="flex items-center gap-2">
              <input
                value={aiHint}
                onChange={(e) => setAiHint(e.target.value)}
                placeholder="e.g., buffet biryani or bakery buns..."
                className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs focus:border-emerald-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => handleAiAssist()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Smart Food Scanner
              </button>
            </div>
          </div>

          {/* Multi-Row Food List / Table */}
          <div className="overflow-x-auto rounded-2xl border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-2.5 font-bold">Food Item Name</th>
                  <th className="px-3 py-2.5 font-bold">Category</th>
                  <th className="px-3 py-2.5 font-bold">Portions</th>
                  <th className="px-3 py-2.5 font-bold">Prep (Hrs Ago)</th>
                  <th className="px-3 py-2.5 font-bold">Deadline (Hrs)</th>
                  <th className="px-3 py-2.5 font-bold">Free / Low Price</th>
                  <th className="px-3 py-2.5 font-bold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {foodRows.map((row, idx) => (
                  <tr key={idx}>
                    <td className="p-2 min-w-[190px]">
                      <input
                        required
                        value={row.foodName}
                        onChange={(e) => updateRow(idx, { foodName: e.target.value })}
                        placeholder="e.g., Veg Pulao & Dal"
                        className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs focus:border-emerald-500 focus:outline-none"
                      />
                    </td>
                    <td className="p-2">
                      <select
                        value={row.category}
                        onChange={(e) =>
                          updateRow(idx, { category: e.target.value as FoodCategory })
                        }
                        className="rounded-lg border border-slate-200 px-2 py-1.5 text-xs focus:border-emerald-500 focus:outline-none"
                      >
                        <option value="cooked_veg">Cooked Veg</option>
                        <option value="cooked_nonveg">Cooked Non-Veg</option>
                        <option value="bakery">Bakery</option>
                        <option value="packaged">Packaged</option>
                        <option value="raw">Raw Produce</option>
                      </select>
                    </td>
                    <td className="p-2 w-20">
                      <input
                        type="number"
                        min={1}
                        required
                        value={row.quantity}
                        onChange={(e) => updateRow(idx, { quantity: Number(e.target.value) })}
                        className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs"
                      />
                    </td>
                    <td className="p-2 w-24">
                      <input
                        type="number"
                        step="0.5"
                        min={0}
                        max={48}
                        required
                        value={row.hoursSincePrep}
                        onChange={(e) =>
                          updateRow(idx, { hoursSincePrep: Number(e.target.value) })
                        }
                        className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs"
                      />
                    </td>
                    <td className="p-2 w-24">
                      <input
                        type="number"
                        min={1}
                        max={48}
                        required
                        value={row.hoursValid}
                        onChange={(e) => updateRow(idx, { hoursValid: Number(e.target.value) })}
                        className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs"
                      />
                    </td>
                    <td className="p-2 min-w-[175px]">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            updateRow(idx, { isDiscountedSale: !row.isDiscountedSale })
                          }
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                            row.isDiscountedSale
                              ? "bg-amber-500 text-white"
                              : "bg-emerald-600 text-white"
                          }`}
                        >
                          <Tag className="h-3 w-3" />
                          {row.isDiscountedSale ? "Low Price" : "FREE"}
                        </button>
                        {row.isDiscountedSale && (
                          <div className="flex items-center gap-0.5">
                            <IndianRupee className="h-3 w-3 text-amber-700" />
                            <input
                              type="number"
                              min={1}
                              value={row.priceInr}
                              onChange={(e) =>
                                updateRow(idx, { priceInr: Number(e.target.value) })
                              }
                              className="w-14 rounded-lg border border-amber-300 px-1.5 py-1 text-xs font-bold"
                            />
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="p-2 text-right">
                      <button
                        type="button"
                        onClick={() => removeFoodRow(idx)}
                        disabled={foodRows.length <= 1}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30"
                        title="Remove row"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex justify-start">
            <button
              type="button"
              onClick={addFoodRow}
              className="inline-flex items-center gap-1.5 rounded-xl border border-dashed border-emerald-400 bg-emerald-50/60 px-3.5 py-2 text-xs font-bold text-emerald-700 hover:bg-emerald-100"
            >
              <Plus className="h-4 w-4" />
              Add Another Food Item Row
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Storage Instructions
              </label>
              <input
                required
                value={storage}
                onChange={(e) => setStorage(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Dietary / Allergen Info
              </label>
              <input
                value={allergens}
                onChange={(e) => setAllergens(e.target.value)}
                placeholder="e.g., Pure Veg, Contains Dairy/Nuts"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Larger Upload Image Section */}
          <div className="rounded-2xl border-2 border-dashed border-emerald-300 bg-emerald-50/40 p-6">
            <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
              <div className="flex items-center gap-4">
                {imageUrl ? (
                  <img
                    src={imageUrl}
                    alt="Uploaded food preview"
                    className="h-24 w-24 shrink-0 rounded-2xl object-cover border-2 border-emerald-500 shadow-md"
                  />
                ) : (
                  <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl bg-white border border-emerald-200 text-emerald-600 shadow-sm">
                    <ImagePlus className="h-10 w-10" />
                  </div>
                )}
                <div className="space-y-1">
                  <p className="text-sm font-bold text-slate-900">
                    Upload Leftover Food Photo
                  </p>
                  <p className="text-xs text-slate-600">
                    Recipients will see this photo on the Home Page &amp; Recipient Board.
                  </p>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 shadow-sm">
                      <ImagePlus className="h-4 w-4" />
                      {imageUrl ? "Change Food Photo" : "Choose Food Photo"}
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleImageFile}
                        className="hidden"
                      />
                    </label>
                    {imageUrl && (
                      <button
                        type="button"
                        onClick={() => handleAiAssist(imageUrl, imageName)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800"
                      >
                        <Camera className="h-4 w-4" />
                        Scan Photo with AI
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-emerald-600 px-6 py-3 text-sm font-bold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50"
            >
              {submitting ? "Publishing..." : `Publish Food List (${foodRows.length})`}
            </button>
          </div>
        </form>
      )}

      {/* Main Grid: Donations + Map & Matches */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-6">
          <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500">
            My Donations ({myDonations.length})
          </h3>

          {myDonations.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
              No donations yet for this organization. Click &ldquo;Donate Surplus Food&rdquo; above.
            </div>
          ) : (
            myDonations.map((don) => (
              <div
                key={don.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-emerald-200"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <img
                      src={getFoodImage(don)}
                      alt={don.food_name}
                      className="h-14 w-14 shrink-0 rounded-xl object-cover border border-slate-100"
                    />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <VegBadge category={don.category} />
                        <span className="font-bold text-slate-900">{don.food_name}</span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            don.safety_status === "approved"
                              ? "bg-emerald-100 text-emerald-700"
                              : don.safety_status === "rejected"
                              ? "bg-rose-100 text-rose-700"
                              : "bg-amber-100 text-amber-700"
                          }`}
                        >
                          {don.safety_status.replace("_", " ")}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        {don.remaining_quantity} / {don.total_quantity} portions •{" "}
                        <span className="font-semibold text-slate-700">
                          {formatPrepAgo(don.prep_time)}
                        </span>{" "}
                        •{" "}
                        <span className="inline-flex items-center gap-1 font-medium text-amber-700">
                          <Clock className="h-3 w-3" /> {getCountdown(don.pickup_deadline)}
                        </span>
                        {don.is_discounted_sale && don.price_inr > 0 ? (
                          <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 font-bold text-amber-800">
                            ₹{don.price_inr}/portion
                          </span>
                        ) : (
                          <span className="ml-2 rounded bg-emerald-50 px-1.5 py-0.5 font-bold text-emerald-700">
                            FREE
                          </span>
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {don.safety_status === "approved" && don.remaining_quantity > 0 && (
                      <>
                        <ShareAlertButton donation={don} />
                        <button
                          onClick={() => handleLoadMatches(don)}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                        >
                          <Users className="h-3.5 w-3.5" />
                          View Matches
                        </button>
                      </>
                    )}
                    {don.listing_status === "available" && (
                      <button
                        onClick={() => handleCancel(don.id)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        title="Cancel Listing"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}

          {/* Incoming Pickups & Handover */}
          <h3 className="pt-2 text-sm font-bold uppercase tracking-wider text-slate-500">
            Scheduled Pickups &amp; Handovers ({myDeliveries.length})
          </h3>
          {myDeliveries.map((del) => (
            <div
              key={del.id}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-slate-900">{del.food_name}</p>
                  <p className="text-xs text-slate-600">
                    Recipient: <strong>{del.recipient_name}</strong> ({del.quantity_claimed} portions)
                  </p>
                </div>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold uppercase text-slate-700">
                  {del.status.replace("_", " ")}
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
                <ContactActions
                  phone={del.recipient_phone}
                  label={del.recipient_name}
                  foodName={del.food_name}
                />

                {del.status === "reserved" && (
                  <button
                    onClick={() => handleVerifyPickup(del.id, del.pickup_otp)}
                    className="rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    Mark Picked Up
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Right Column: Dual Map + Smart Match Results */}
        <div className="space-y-4 lg:col-span-6">
          <DualMapView
            organizations={allOrgs}
            selectedOrigin={
              activeDonor
                ? {
                    lat: activeDonor.latitude,
                    lng: activeDonor.longitude,
                    label: activeDonor.name,
                  }
                : null
            }
            selectedDestination={mapDest}
            routeSummary={mapRouteSummary}
          />

          {selectedDonation && (
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-slate-900">
                  Smart Matches for: {selectedDonation.food_name}
                </h4>
                <span className="text-[11px] text-slate-500">
                  Weighted demo formula (30/25/20/15/10)
                </span>
              </div>

              {matches.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No eligible matches found (ensure listing is approved &amp; unexpired).
                </p>
              ) : (
                <div className="space-y-2.5">
                  {matches.map((m) => (
                    <div
                      key={m.recipient_id}
                      onClick={() => setSelectedMatch(m)}
                      className={`cursor-pointer rounded-xl border p-3 transition ${
                        selectedMatch?.recipient_id === m.recipient_id
                          ? "border-emerald-500 bg-emerald-50/40"
                          : "border-slate-200 hover:border-emerald-300"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-bold text-slate-900">
                          {m.recipient_name}
                        </span>
                        <span className="rounded-full bg-emerald-600 px-2.5 py-0.5 text-xs font-bold text-white">
                          {m.match_score}% Match
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-600">
                        {m.explanations.join(" • ")}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                        <span>
                          ~{m.est_road_distance_km} km • {m.est_travel_minutes} mins • Est.
                          Fuel ₹{m.est_fuel_cost_inr}
                        </span>
                        <ContactActions
                          phone={m.recipient_phone}
                          label={m.recipient_name}
                          foodName={selectedDonation.food_name}
                          compact
                        />
                      </div>
                      {m.pooled_trip_note && (
                        <p className="mt-1.5 rounded-lg bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-800">
                          {m.pooled_trip_note}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
      </>
      )}
    </div>
  );
}
