import { useState } from "react";
import { Award, Bike, CheckCircle2, MapPin, Navigation } from "lucide-react";
import { api } from "../api";
import type { Delivery, Organization } from "../types";
import { ContactActions } from "./ContactActions";
import { DualMapView } from "./DualMapView";

interface VolunteerDashboardProps {
  deliveries: Delivery[];
  allOrgs: Organization[];
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
}

export function VolunteerDashboard({
  deliveries,
  allOrgs,
  onRefresh,
  onToast,
}: VolunteerDashboardProps) {
  const [riderName, setRiderName] = useState("Karthik S (Student Rider)");
  const [selectedDelivery, setSelectedDelivery] = useState<Delivery | null>(
    deliveries[0] || null
  );

  const myRuns = deliveries.filter(
    (d) => d.volunteer_name && d.volunteer_name === riderName
  );
  const completedCount = myRuns.filter((d) => d.status === "completed").length;
  const rescuePoints = myRuns.length * 50 + completedCount * 50;

  const availableRuns = deliveries.filter((d) => d.status === "reserved");

  const handleAcceptRun = async (del: Delivery) => {
    try {
      await api.assignVolunteer(del.id, riderName);
      setSelectedDelivery(del);
      onToast(`Accepted rescue run! +50 Rescue Points earned.`);
      await onRefresh();
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : "Could not accept run");
    }
  };

  return (
    <div className="space-y-6">
      {/* Rider Profile & Rescue Points Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-3.5">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-600 text-white shadow">
            <Bike className="h-6 w-6" />
          </span>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-600">
              Student &amp; Volunteer Courier Mode
            </p>
            <input
              value={riderName}
              onChange={(e) => setRiderName(e.target.value)}
              className="mt-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-sm font-bold text-slate-900 focus:border-emerald-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-2.5">
          <Award className="h-6 w-6 text-amber-600" />
          <div>
            <p className="text-[11px] font-semibold text-amber-800">Rescue Points</p>
            <p className="text-lg font-extrabold text-amber-900">{rescuePoints} pts</p>
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-6">
          <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500">
            Active Pickup &amp; Drop Runs ({availableRuns.length})
          </h3>

          {availableRuns.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
              No pending pickup runs right now. Claim a donation in Recipient Board to create a run!
            </div>
          ) : (
            availableRuns.map((del) => (
              <div
                key={del.id}
                onClick={() => setSelectedDelivery(del)}
                className={`cursor-pointer rounded-2xl border bg-white p-4 shadow-sm transition space-y-3 ${
                  selectedDelivery?.id === del.id
                    ? "border-emerald-500 ring-2 ring-emerald-100"
                    : "border-slate-200 hover:border-emerald-300"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-bold text-slate-900">{del.food_name}</p>
                    <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-600">
                      <MapPin className="h-3.5 w-3.5 text-emerald-600" />
                      {del.donor_name} → {del.recipient_name}
                    </p>
                    <p className="mt-0.5 flex items-center gap-1 text-xs font-medium text-emerald-700">
                      <Navigation className="h-3 w-3" />
                      ~{del.est_distance_km} km • ~{del.est_travel_minutes} mins •{" "}
                      {del.quantity_claimed} portions
                    </p>
                  </div>
                  <span className="rounded-lg bg-slate-900 px-2.5 py-1 font-mono text-xs font-bold text-white">
                    {del.pickup_otp}
                  </span>
                </div>

                <div
                  className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3"
                  onClick={(e) => e.stopPropagation()}
                >
                  <ContactActions
                    phone={del.donor_phone}
                    label={del.donor_name}
                    foodName={del.food_name}
                    pickupOtp={del.pickup_otp}
                    compact
                  />
                  {del.volunteer_name ? (
                    <span className="inline-flex items-center gap-1 rounded-xl bg-emerald-100 px-3 py-1.5 text-xs font-bold text-emerald-700">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Assigned: {del.volunteer_name}
                    </span>
                  ) : (
                    <button
                      onClick={() => handleAcceptRun(del)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                    >
                      <Bike className="h-3.5 w-3.5" />
                      Accept Run (+50 pts)
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        <div className="lg:col-span-6">
          <DualMapView
            organizations={allOrgs}
            selectedOrigin={
              selectedDelivery
                ? {
                    lat: selectedDelivery.donor_lat,
                    lng: selectedDelivery.donor_lng,
                    label: selectedDelivery.donor_name,
                  }
                : null
            }
            selectedDestination={
              selectedDelivery
                ? {
                    lat: selectedDelivery.recipient_lat,
                    lng: selectedDelivery.recipient_lng,
                    label: selectedDelivery.recipient_name,
                  }
                : null
            }
            routeSummary={
              selectedDelivery
                ? {
                    distanceKm: selectedDelivery.est_distance_km,
                    travelMins: selectedDelivery.est_travel_minutes,
                    fuelCostInr: selectedDelivery.est_fuel_cost_inr,
                  }
                : null
            }
          />
        </div>
      </div>
    </div>
  );
}
