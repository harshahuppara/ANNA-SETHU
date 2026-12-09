import { useState } from "react";
import {
  Award,
  Camera,
  Clock,
  History,
  ImagePlus,
  IndianRupee,
  KeyRound,
  PlusCircle,
  Sparkles,
  Tag,
  Trash2,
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
import { ContactActions } from "./ContactActions";
import { DualMapView } from "./DualMapView";
import { formatPrepAgo } from "./FoodDetailModal";
import { VegBadge } from "./VegBadge";

interface DonorDashboardProps {
  donors: Organization[];
  allOrgs: Organization[];
  activeDonor: Organization | null;
  onSelectDonor: (org: Organization) => void;
  onEnterNewDetails: () => void;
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
  donations,
  deliveries,
  onRefresh,
  onToast,
}: DonorDashboardProps) {
  const [activeTab, setActiveTab] = useState<"workspace" | "history">("workspace");
  const [showForm, setShowForm] = useState(true);
  const [foodName, setFoodName] = useState("");
  const [category, setCategory] = useState<FoodCategory>("cooked_veg");
  const [quantity, setQuantity] = useState(40);
  const [hoursSincePrep, setHoursSincePrep] = useState(1);
  const [hoursValid, setHoursValid] = useState(4);
  const [storage, setStorage] = useState("Keep covered above 65°C in clean containers");
  const [allergens, setAllergens] = useState("Pure Veg (May contain Dairy)");
  const [imageUrl, setImageUrl] = useState("");
  const [imageName, setImageName] = useState("");
  const [isDiscountedSale, setIsDiscountedSale] = useState(false);
  const [priceInr, setPriceInr] = useState(25);
  const [aiHint, setAiHint] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [selectedDonation, setSelectedDonation] = useState<Donation | null>(null);
  const [matches, setMatches] = useState<MatchRecommendation[]>([]);
  const [selectedMatch, setSelectedMatch] = useState<MatchRecommendation | null>(null);
  const [otpInputs, setOtpInputs] = useState<Record<string, string>>({});

  const myDonations = donations.filter((d) => !activeDonor || d.donor_id === activeDonor.id);
  const myDeliveries = deliveries.filter((d) => !activeDonor || d.donor_id === activeDonor.id);

  const handleAiAssist = async (imgBase64?: string, imgName?: string) => {
    try {
      const res = await api.aiAssistDonation(
        aiHint || foodName || "veg meal trays",
        imgName || imageName || undefined,
        imgBase64 || (imageUrl.startsWith("data:") ? imageUrl : undefined)
      );
      setFoodName(res.suggested_food_name);
      setCategory(res.suggested_category);
      setQuantity(res.suggested_portions);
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
    setSubmitting(true);
    try {
      const deadline = new Date(Date.now() + hoursValid * 3600 * 1000).toISOString();
      await api.createDonation({
        donor_id: activeDonor.id,
        food_name: foodName,
        category,
        total_quantity: Number(quantity),
        hours_since_prep: Number(hoursSincePrep),
        pickup_deadline: deadline,
        storage_instructions: storage,
        image_url: imageUrl || undefined,
        contact_phone: activeDonor.contact_phone,
        is_discounted_sale: isDiscountedSale,
        price_inr: isDiscountedSale ? Number(priceInr) : 0,
        allergens,
      });
      onToast("Food uploaded! Now visible on Home Page & Recipient Board.");
      setFoodName("");
      setImageUrl("");
      setIsDiscountedSale(false);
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

  const handleVerifyPickup = async (deliveryId: string) => {
    const code = otpInputs[deliveryId] || "";
    try {
      await api.verifyPickupOtp(deliveryId, code);
      onToast("Pickup OTP verified! Food is in transit.");
      await onRefresh();
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : "Invalid OTP");
    }
  };

  const handleCancel = async (id: string) => {
    await api.cancelDonation(id);
    onToast("Donation cancelled.");
    await onRefresh();
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-3.5">
          <img
            src={
              activeDonor?.avatar_url ||
              "https://images.unsplash.com/photo-1577219491135-ce391730fb2c?w=200&auto=format&fit=crop"
            }
            alt={activeDonor?.name || "Donor Profile"}
            className="h-14 w-14 shrink-0 rounded-full object-cover border-2 border-emerald-500 shadow-sm"
          />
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
                <span className="text-xs text-slate-500">
                  {activeDonor.address}, {activeDonor.city} • {activeDonor.contact_phone}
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
                        portions • OTP: <span className="font-mono">{del.pickup_otp}</span>
                      </p>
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

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Food Name
              </label>
              <input
                required
                value={foodName}
                onChange={(e) => setFoodName(e.target.value)}
                placeholder="e.g., Vegetarian Pulao & Raita Trays"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as FoodCategory)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              >
                <option value="cooked_veg">Cooked Veg</option>
                <option value="cooked_nonveg">Cooked Non-Veg</option>
                <option value="bakery">Bakery</option>
                <option value="packaged">Packaged</option>
                <option value="raw">Raw Produce</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Portions / Quantity
              </label>
              <input
                type="number"
                min={1}
                required
                value={quantity}
                onChange={(e) => setQuantity(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Time Since Preparation (Hours ago)
              </label>
              <input
                type="number"
                step="0.5"
                min={0}
                max={48}
                required
                value={hoursSincePrep}
                onChange={(e) => setHoursSincePrep(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Pickup Deadline (Hours from now)
              </label>
              <input
                type="number"
                min={1}
                max={48}
                required
                value={hoursValid}
                onChange={(e) => setHoursValid(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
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

            <div className="sm:col-span-2">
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

            {/* Image Upload + Smart Camera Scan */}
            <div className="sm:col-span-2">
              <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                <ImagePlus className="h-3.5 w-3.5 text-emerald-600" />
                Upload Leftover Food Photo
              </label>
              <div className="flex flex-wrap items-center gap-3">
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageFile}
                  className="text-xs text-slate-600 file:mr-3 file:rounded-xl file:border-0 file:bg-emerald-50 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-emerald-700 hover:file:bg-emerald-100"
                />
                {imageUrl && (
                  <>
                    <img
                      src={imageUrl}
                      alt="Preview"
                      className="h-12 w-12 rounded-xl object-cover border border-emerald-200"
                    />
                    <button
                      type="button"
                      onClick={() => handleAiAssist(imageUrl, imageName)}
                      className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                    >
                      <Camera className="h-3.5 w-3.5" />
                      Scan Photo
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Half / Low Price Toggle */}
            <div className="sm:col-span-2 rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Tag className="h-4 w-4 text-amber-600" />
                  <div>
                    <p className="text-xs font-bold text-slate-800">
                      Sell at Half / Low Price?
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Enable to set a low/half price per portion instead of free donation.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsDiscountedSale((v) => !v)}
                  className={`rounded-full px-4 py-1.5 text-xs font-bold transition ${
                    isDiscountedSale
                      ? "bg-amber-500 text-white shadow-sm"
                      : "bg-emerald-600 text-white"
                  }`}
                >
                  {isDiscountedSale ? "Low Price Enabled" : "FREE Donation (Click to Sell)"}
                </button>
              </div>

              {isDiscountedSale && (
                <div className="mt-3 flex items-center gap-2">
                  <IndianRupee className="h-4 w-4 text-amber-600" />
                  <input
                    type="number"
                    min={1}
                    required
                    value={priceInr}
                    onChange={(e) => setPriceInr(Number(e.target.value))}
                    className="w-36 rounded-xl border border-amber-300 bg-white px-3 py-1.5 text-sm font-bold text-slate-900 focus:outline-none"
                  />
                  <span className="text-xs font-medium text-slate-600">
                    ₹ per portion (decided by you)
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              {submitting ? "Uploading..." : "Publish Surplus Food"}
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

                  <div className="flex items-center gap-1.5">
                    {don.safety_status === "approved" &&
                      don.remaining_quantity > 0 && (
                        <button
                          onClick={() => handleLoadMatches(don)}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                        >
                          <Users className="h-3.5 w-3.5" />
                          View Matches
                        </button>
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

          {/* Incoming Pickups & OTP Verification */}
          <h3 className="pt-2 text-sm font-bold uppercase tracking-wider text-slate-500">
            Scheduled Pickups & Handover OTP ({myDeliveries.length})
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
                  pickupOtp={del.pickup_otp}
                />

                {del.status === "reserved" && (
                  <div className="flex items-center gap-2">
                    <KeyRound className="h-4 w-4 text-emerald-600" />
                    <input
                      placeholder={del.pickup_otp}
                      value={otpInputs[del.id] || ""}
                      onChange={(e) =>
                        setOtpInputs((prev) => ({ ...prev, [del.id]: e.target.value }))
                      }
                      className="w-24 rounded-lg border border-slate-200 px-2 py-1 text-xs font-mono uppercase"
                    />
                    <button
                      onClick={() => handleVerifyPickup(del.id)}
                      className="rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white hover:bg-slate-800"
                    >
                      Verify Pickup
                    </button>
                  </div>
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
            selectedDestination={
              selectedMatch
                ? {
                    lat: selectedMatch.recipient_lat,
                    lng: selectedMatch.recipient_lng,
                    label: selectedMatch.recipient_name,
                  }
                : null
            }
            routeSummary={
              selectedMatch
                ? {
                    distanceKm: selectedMatch.est_road_distance_km,
                    travelMins: selectedMatch.est_travel_minutes,
                    fuelCostInr: selectedMatch.est_fuel_cost_inr,
                  }
                : null
            }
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
