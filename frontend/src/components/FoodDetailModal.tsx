import {
  Clock,
  IndianRupee,
  MapPin,
  Navigation,
  Phone,
  Utensils,
  X,
} from "lucide-react";
import type { Donation, Organization } from "../types";
import { estimateRoadRoute } from "../utils/geo";
import { getFoodImage } from "../utils/foodImages";
import { ContactActions, ShareAlertButton } from "./ContactActions";
import { DualMapView } from "./DualMapView";
import { getEffectivePrice, VegBadge } from "./VegBadge";

interface FoodDetailModalProps {
  donation: Donation | null;
  activeRecipient?: Organization | null;
  allOrgs?: Organization[];
  onClose: () => void;
  onClaimClick?: (donation: Donation) => void;
}

export function formatPrepAgo(prepIso: string) {
  const diffMins = Math.max(
    1,
    Math.floor((Date.now() - new Date(prepIso).getTime()) / 60000)
  );
  if (diffMins < 60) return `Prepared ${diffMins} mins ago`;
  const hrs = (diffMins / 60).toFixed(1).replace(/\.0$/, "");
  return `Prepared ${hrs} hr${hrs === "1" ? "" : "s"} ago`;
}

export function FoodDetailModal({
  donation,
  activeRecipient,
  allOrgs = [],
  onClose,
  onClaimClick,
}: FoodDetailModalProps) {
  if (!donation) return null;

  const routeInfo = activeRecipient
    ? estimateRoadRoute(
        donation.donor_lat,
        donation.donor_lng,
        activeRecipient.latitude,
        activeRecipient.longitude
      )
    : null;
  const pricing = getEffectivePrice(donation);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white shadow-2xl">
        <div className="relative h-56 w-full bg-slate-100">
          <img
            src={getFoodImage(donation)}
            alt={donation.food_name}
            className="h-full w-full object-cover"
          />
          <button
            onClick={onClose}
            className="absolute right-3 top-3 rounded-full bg-white/90 p-2 text-slate-700 shadow hover:bg-white"
          >
            <X className="h-4 w-4" />
          </button>

          <div className="absolute bottom-3 left-3 flex flex-wrap gap-2">
            {pricing.autoFreeTriggered ? (
              <span className="animate-pulse rounded-full bg-rose-600 px-3 py-1 text-xs font-extrabold text-white shadow">
                URGENT RESCUE • AUTO-FREE (Final 30m!)
              </span>
            ) : !pricing.isFree ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500 px-3 py-1 text-xs font-extrabold text-white shadow">
                <IndianRupee className="h-3.5 w-3.5" />
                Low Price: ₹{pricing.effectivePrice} / portion
              </span>
            ) : (
              <span className="rounded-full bg-emerald-600 px-3 py-1 text-xs font-extrabold text-white shadow">
                FREE Surplus Food
              </span>
            )}
            {pricing.isUrgent && !pricing.autoFreeTriggered && (
              <span className="animate-pulse rounded-full bg-rose-600 px-3 py-1 text-xs font-bold text-white shadow">
                Urgent (&lt;1h left)
              </span>
            )}
            <span className="rounded-full bg-slate-900/80 px-3 py-1 text-xs font-semibold text-white">
              {donation.remaining_quantity} / {donation.total_quantity} portions left
            </span>
          </div>
        </div>

        <div className="p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <VegBadge category={donation.category} />
                <h2 className="text-xl font-extrabold text-slate-900">
                  {donation.food_name}
                </h2>
              </div>
              <p className="mt-1 flex flex-wrap items-center gap-3 text-xs font-medium text-slate-500">
                <span className="inline-flex items-center gap-1 font-bold text-emerald-700">
                  {donation.remaining_quantity} / {donation.total_quantity}{" "}
                  {donation.quantity_unit || "portions"} left
                </span>
                <span className="inline-flex items-center gap-1 text-amber-700">
                  <Clock className="h-3.5 w-3.5" />
                  {formatPrepAgo(donation.prep_time)} • Expires{" "}
                  {new Date(donation.pickup_deadline).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Utensils className="h-3.5 w-3.5 text-emerald-600" />
                  {donation.category.replace("_", " ")}
                </span>
                {donation.allergens && (
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] text-slate-700">
                    {donation.allergens}
                  </span>
                )}
              </p>
            </div>

            {routeInfo && activeRecipient && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-right">
                <p className="inline-flex items-center gap-1 text-xs font-extrabold text-emerald-800">
                  <Navigation className="h-3.5 w-3.5" />
                  ~{routeInfo.distanceKm} km from your location
                </p>
                <p className="text-[11px] font-medium text-emerald-700">
                  ~{routeInfo.travelMins} mins • Est. Fuel ₹{routeInfo.fuelCostInr}
                </p>
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 text-xs space-y-1">
            <p className="font-bold text-slate-800">Storage &amp; Container Policy</p>
            <p className="text-slate-600">{donation.storage_instructions}</p>
            <p className="font-semibold text-emerald-700">
              {donation.container_policy === "return_next_day"
                ? "Container Policy: Packed in Steel Vessels (Return Next Day)"
                : "Container Policy: Bring Your Own Containers"}
            </p>
          </div>

          {/* Live Route Map between Donor and Recipient */}
          {allOrgs.length > 0 && (
            <DualMapView
              organizations={allOrgs}
              selectedOrigin={{
                lat: donation.donor_lat,
                lng: donation.donor_lng,
                label: donation.donor_name,
              }}
              selectedDestination={
                activeRecipient
                  ? {
                      lat: activeRecipient.latitude,
                      lng: activeRecipient.longitude,
                      label: activeRecipient.name,
                    }
                  : null
              }
              routeSummary={routeInfo}
              heightClass="h-[220px]"
            />
          )}

          {/* Donor Contact Details */}
          <div className="rounded-2xl border border-emerald-100 bg-emerald-50/50 p-4 space-y-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                Donor Details
              </p>
              <p className="text-sm font-bold text-slate-900">{donation.donor_name}</p>
              <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-600">
                <MapPin className="h-3.5 w-3.5 text-emerald-600" />
                {donation.donor_address}
              </p>
              <p className="mt-0.5 flex items-center gap-1 text-xs font-semibold text-slate-800">
                <Phone className="h-3.5 w-3.5 text-emerald-600" />
                {donation.contact_phone}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex flex-wrap items-center gap-2">
                <ContactActions
                  phone={donation.contact_phone}
                  label={donation.donor_name}
                  foodName={donation.food_name}
                />
                <ShareAlertButton donation={donation} />
              </div>
              {onClaimClick && donation.remaining_quantity > 0 && (
                <button
                  onClick={() => {
                    onClose();
                    onClaimClick(donation);
                  }}
                  className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow hover:bg-emerald-700"
                >
                  Claim Portions
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
