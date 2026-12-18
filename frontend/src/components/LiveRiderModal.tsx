import { useEffect } from "react";
import { Bike, Copy, MapPin, Navigation, Share2, X } from "lucide-react";
import type { Delivery, Organization } from "../types";
import { DualMapView } from "./DualMapView";

interface LiveRiderModalProps {
  delivery: Delivery;
  organizations: Organization[];
  onRefresh: () => Promise<void>;
  onClose: () => void;
  onToast: (msg: string) => void;
}

export function LiveRiderModal({
  delivery,
  organizations,
  onRefresh,
  onClose,
  onToast,
}: LiveRiderModalProps) {
  // Poll every 6 seconds while modal is open so Donor/Recipient see live GPS updates
  useEffect(() => {
    const id = window.setInterval(() => {
      onRefresh().catch(() => {});
    }, 6000);
    return () => window.clearInterval(id);
  }, [onRefresh]);

  const vehicle =
    delivery.volunteer_vehicle === "auto" || delivery.volunteer_vehicle === "van"
      ? delivery.volunteer_vehicle
      : "bike";

  const hasLiveCoords =
    typeof delivery.volunteer_lat === "number" &&
    typeof delivery.volunteer_lng === "number";

  const shareText = `Anna Sethu Live Delivery Tracking:\nFood: ${delivery.food_name} (${delivery.quantity_claimed} portions)\nFrom: ${delivery.donor_name}\nTo: ${delivery.recipient_name}\nRider: ${delivery.volunteer_name || "Volunteer Courier"}\nStatus: ${delivery.status.toUpperCase()}\nTrack here: ${window.location.origin}`;

  const handleCopyLink = () => {
    navigator.clipboard
      ?.writeText(`${window.location.origin}/?track=${delivery.id}`)
      .then(() => onToast("Tracking link copied to clipboard!"))
      .catch(() => onToast("Tracking link ready to share."));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-2xl overflow-hidden rounded-3xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 bg-emerald-700 px-5 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/20">
              <Bike className="h-5 w-5" />
            </span>
            <div>
              <h3 className="text-sm font-extrabold">
                Live Rider Tracking • {delivery.food_name}
              </h3>
              <p className="text-[11px] text-emerald-100">
                {delivery.donor_name} → {delivery.recipient_name} •{" "}
                {delivery.volunteer_name || "Awaiting Rider"}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-full p-1.5 text-white/80 hover:bg-white/20 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs">
            <div className="flex items-center gap-2">
              <span
                className={`h-2.5 w-2.5 rounded-full ${
                  hasLiveCoords ? "animate-ping bg-emerald-500" : "bg-amber-400"
                }`}
              />
              <span className="font-bold text-slate-800">
                {hasLiveCoords
                  ? `Live GPS Active (${vehicle.toUpperCase()}): ${delivery.volunteer_lat?.toFixed(4)}, ${delivery.volunteer_lng?.toFixed(4)}`
                  : "Waiting for volunteer to start live GPS broadcast..."}
              </span>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
              <Navigation className="h-3 w-3" />
              ~{delivery.est_distance_km} km • ~{delivery.est_travel_minutes} mins
            </span>
          </div>

          <DualMapView
            organizations={organizations}
            selectedOrigin={{
              lat: delivery.donor_lat,
              lng: delivery.donor_lng,
              label: `Pickup: ${delivery.donor_name}`,
            }}
            selectedDestination={{
              lat: delivery.recipient_lat,
              lng: delivery.recipient_lng,
              label: `Drop-off: ${delivery.recipient_name}`,
            }}
            liveVehicle={
              hasLiveCoords
                ? {
                    lat: delivery.volunteer_lat!,
                    lng: delivery.volunteer_lng!,
                    vehicle,
                    label: `${delivery.volunteer_name || "Rider"} (${vehicle})`,
                  }
                : null
            }
            routeSummary={{
              distanceKm: delivery.est_distance_km,
              travelMins: delivery.est_travel_minutes,
              fuelCostInr: delivery.est_fuel_cost_inr,
            }}
            heightClass="h-72"
          />

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <p className="flex items-center gap-1 text-[11px] text-slate-500">
              <MapPin className="h-3.5 w-3.5 text-emerald-600" />
              Auto-refreshes every 6 seconds
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleCopyLink}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                <Copy className="h-3.5 w-3.5" />
                Copy Tracking Link
              </button>
              <a
                href={`https://wa.me/?text=${encodeURIComponent(shareText)}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
              >
                <Share2 className="h-3.5 w-3.5" />
                Share on WhatsApp
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
