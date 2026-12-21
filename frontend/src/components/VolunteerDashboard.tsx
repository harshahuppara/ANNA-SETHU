import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Award,
  Banknote,
  Bike,
  CheckCircle2,
  Clock,
  IndianRupee,
  LocateFixed,
  MapPin,
  Navigation,
  PackageCheck,
  Play,
  Route,
  Square,
  Truck,
} from "lucide-react";
import { api } from "../api";
import type { Delivery, Donation, Organization } from "../types";
import { estimateRoadRoute } from "../utils/geo";
import { getFoodImage } from "../utils/foodImages";
import { ContactActions } from "./ContactActions";
import { DualMapView } from "./DualMapView";
import type { VehicleType, VolunteerProfile } from "./VolunteerLoginCard";

interface VolunteerDashboardProps {
  volunteer: VolunteerProfile;
  onSwitchVolunteer: () => void;
  deliveries: Delivery[];
  donations: Donation[];
  allOrgs: Organization[];
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
}

const VEHICLE_CAPACITY: Record<VehicleType, { label: string; maxPortions: number }> = {
  bike: { label: "Bike / Scooter (≤30 portions)", maxPortions: 30 },
  auto: { label: "Auto / Car (≤80 portions)", maxPortions: 80 },
  van: { label: "Delivery Van (100+ portions)", maxPortions: 5000 },
};

export function VolunteerDashboard({
  volunteer,
  onSwitchVolunteer,
  deliveries,
  donations,
  allOrgs,
  onRefresh,
  onToast,
}: VolunteerDashboardProps) {
  const riderName = volunteer.name;
  const [vehicle, setVehicle] = useState<VehicleType>(volunteer.vehicle || "bike");
  const [currentUpiId, setCurrentUpiId] = useState(volunteer.upiId || "");
  const [onlyFitsVehicle, setOnlyFitsVehicle] = useState(false);
  const [pooledIds, setPooledIds] = useState<string[]>([]);
  const [selectedDelivery, setSelectedDelivery] = useState<Delivery | null>(
    deliveries[0] || null
  );
  const [gpsEnabled, setGpsEnabled] = useState(false);
  const [simulating, setSimulating] = useState(false);
  const [livePos, setLivePos] = useState<{ lat: number; lng: number } | null>(null);
  const [routeCoords, setRouteCoords] = useState<[number, number][]>([]);
  const [pickupOtpInputs, setPickupOtpInputs] = useState<Record<string, string>>({});
  const [dropoffOtpInputs, setDropoffOtpInputs] = useState<Record<string, string>>({});

  const handleRouteCoords = useCallback((coords: [number, number][]) => {
    setRouteCoords(coords);
  }, []);

  // Stream volunteer GPS updates to backend so Donor & Recipient maps see the moving vehicle
  useEffect(() => {
    if (!livePos) return;
    const targetDel =
      selectedDelivery ||
      deliveries.find((d) => d.status === "reserved" || d.status === "picked_up");
    if (!targetDel) return;
    const t = setTimeout(() => {
      api.updateDeliveryLocation(targetDel.id, livePos.lat, livePos.lng, vehicle).catch(() => {});
    }, 400);
    return () => clearTimeout(t);
  }, [livePos, vehicle, selectedDelivery, deliveries]);

  // Real-time browser GPS tracking (navigator.geolocation.watchPosition) with indoor fallback
  useEffect(() => {
    if (!gpsEnabled) return;
    if (!("geolocation" in navigator)) {
      onToast("Geolocation is not supported by your browser.");
      setGpsEnabled(false);
      return;
    }

    let activeWatchId: number | null = null;
    let cancelled = false;
    let gotFirstFix = false;

    const startWatch = (highAccuracy: boolean) => {
      if (cancelled) return;
      if (activeWatchId !== null) {
        navigator.geolocation.clearWatch(activeWatchId);
      }
      activeWatchId = navigator.geolocation.watchPosition(
        (pos) => {
          if (cancelled) return;
          if (!gotFirstFix) {
            gotFirstFix = true;
            onToast("Live GPS connected! Moving marker to your exact location.");
          }
          setLivePos({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        },
        (err) => {
          if (cancelled) return;
          if (err.code === 1) {
            onToast("Location permission denied in browser settings. Enable Location and try again.");
            setGpsEnabled(false);
          } else if (highAccuracy) {
            // Indoors, high-accuracy satellite lock can time out; fall back to Wi-Fi/Cell A-GPS
            onToast("GPS satellite weak indoors — switching to fast Wi-Fi/Network location...");
            startWatch(false);
          } else {
            onToast("Could not get phone location (make sure Phone Location/GPS is turned ON).");
            setGpsEnabled(false);
          }
        },
        {
          enableHighAccuracy: highAccuracy,
          maximumAge: 10000,
          timeout: highAccuracy ? 15000 : 20000,
        }
      );
    };

    startWatch(true);
    return () => {
      cancelled = true;
      if (activeWatchId !== null) {
        navigator.geolocation.clearWatch(activeWatchId);
      }
    };
  }, [gpsEnabled, onToast]);

  // Smoothly animate the chosen vehicle along the OSRM route for indoor/laptop demo
  useEffect(() => {
    if (!simulating) return;
    const path: [number, number][] =
      routeCoords.length >= 2
        ? routeCoords
        : selectedDelivery
        ? [
            [selectedDelivery.donor_lat, selectedDelivery.donor_lng],
            [selectedDelivery.recipient_lat, selectedDelivery.recipient_lng],
          ]
        : [];
    if (path.length < 2) {
      setSimulating(false);
      return;
    }
    let idx = 0;
    setLivePos({ lat: path[0][0], lng: path[0][1] });
    const step = Math.max(1, Math.floor(path.length / 40));
    const timer = setInterval(() => {
      idx += step;
      if (idx >= path.length) {
        idx = path.length - 1;
        setLivePos({ lat: path[idx][0], lng: path[idx][1] });
        clearInterval(timer);
        setSimulating(false);
        onToast("Simulated delivery route completed!");
        return;
      }
      setLivePos({ lat: path[idx][0], lng: path[idx][1] });
    }, 350);
    return () => clearInterval(timer);
  }, [simulating, routeCoords, selectedDelivery, onToast]);

  const maxCap = VEHICLE_CAPACITY[vehicle].maxPortions;

  const myRuns = deliveries.filter(
    (d) => d.volunteer_name && d.volunteer_name === riderName
  );
  const completedCount = myRuns.filter((d) => d.status === "completed").length;
  const rescuePoints = myRuns.length * 50 + completedCount * 50;

  const pendingPayments = deliveries.filter(
    (d) =>
      d.transport_mode === "volunteer_courier" &&
      d.payment_status === "payer_submitted"
  );
  const completedRuns = deliveries.filter(
    (d) =>
      d.transport_mode === "volunteer_courier" &&
      d.status === "completed"
  );

  // 3. Urgent-First Sorting (earliest expiry + shortest distance)
  const readyRuns = useMemo(() => {
    const donMap = new Map(donations.map((d) => [d.id, d]));
    const active = deliveries.filter(
      (d) =>
        (d.status === "reserved" || d.status === "picked_up") &&
        d.transport_mode === "volunteer_courier"
    );
    const filtered = onlyFitsVehicle
      ? active.filter((d) => d.quantity_claimed <= maxCap)
      : active;

    return [...filtered].sort((a, b) => {
      const da = donMap.get(a.donation_id);
      const db = donMap.get(b.donation_id);
      const expA = da ? new Date(da.pickup_deadline).getTime() : Number.MAX_SAFE_INTEGER;
      const expB = db ? new Date(db.pickup_deadline).getTime() : Number.MAX_SAFE_INTEGER;
      if (Math.abs(expA - expB) > 15 * 60000) return expA - expB;
      return a.est_distance_km - b.est_distance_km;
    });
  }, [deliveries, donations, onlyFitsVehicle, maxCap]);

  // 4. Multi-stop pooled route waypoints & fuel savings calculation
  const pooledDeliveries = readyRuns.filter((d) => pooledIds.includes(d.id));
  const multiStops = useMemo(() => {
    if (pooledDeliveries.length < 2) return undefined;
    const stops: { lat: number; lng: number; label: string }[] = [];
    pooledDeliveries.forEach((d) => {
      stops.push({ lat: d.donor_lat, lng: d.donor_lng, label: `Pickup: ${d.donor_name}` });
    });
    pooledDeliveries.forEach((d) => {
      stops.push({
        lat: d.recipient_lat,
        lng: d.recipient_lng,
        label: `Drop: ${d.recipient_name}`,
      });
    });
    return stops;
  }, [pooledDeliveries]);

  const pooledSavings = useMemo(() => {
    if (pooledDeliveries.length < 2 || !multiStops) return null;
    const separateKm = pooledDeliveries.reduce((acc, d) => acc + d.est_distance_km, 0);
    let combinedKm = 0;
    for (let i = 0; i < multiStops.length - 1; i++) {
      combinedKm += estimateRoadRoute(
        multiStops[i].lat,
        multiStops[i].lng,
        multiStops[i + 1].lat,
        multiStops[i + 1].lng
      ).distanceKm;
    }
    const savedKm = Math.max(0.5, Number((separateKm - combinedKm * 0.85).toFixed(2)));
    const savedFuelInr = Number(((savedKm / 14.0) * 102.0).toFixed(1));
    return { savedKm, savedFuelInr };
  }, [pooledDeliveries, multiStops]);

  const togglePool = (id: string) => {
    setPooledIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  // 1. Full 3-step delivery controls
  const handleAcceptRun = async (del: Delivery) => {
    try {
      await api.assignVolunteer(del.id, riderName, currentUpiId.trim());
      setSelectedDelivery(del);
      onToast(`Accepted run! +50 Rescue Points earned.`);
      await onRefresh();
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : "Could not accept run");
    }
  };

  const handleSaveUpi = async () => {
    const trimmed = currentUpiId.trim();
    if (trimmed && !/^[\w.-]+@[\w.-]+$/.test(trimmed)) {
      onToast("Invalid UPI ID format. Example: name@oksbi");
      return;
    }
    try {
      const myActive = deliveries.filter(
        (d) =>
          d.volunteer_name === riderName &&
          d.status !== "completed" &&
          d.status !== "cancelled"
      );
      await Promise.all(
        myActive.map((d) => api.updateDeliveryVolunteerUpi(d.id, trimmed))
      );
      onToast(
        trimmed
          ? `Saved UPI ID (${trimmed}) for your deliveries!`
          : "Cleared UPI ID (Cash only)."
      );
      await onRefresh();
    } catch {
      onToast("Saved UPI ID for future runs.");
    }
  };

  const handleConfirmPaid = async (del: Delivery, method: "paid_upi" | "paid_cash") => {
    try {
      await api.markDeliveryPaid(del.id, method);
      onToast(
        method === "paid_upi"
          ? "Confirmed UPI payment received!"
          : "Confirmed Cash payment received!"
      );
      await onRefresh();
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : "Could not confirm payment");
    }
  };

  const handleMarkPickedUp = async (del: Delivery) => {
    const raw = (pickupOtpInputs[del.id] || "").trim().toUpperCase();
    const code = raw
      ? /^\d{4}$/.test(raw)
        ? `FB-${raw}`
        : raw
      : del.pickup_otp;
    try {
      await api.verifyPickupOtp(del.id, code);
      onToast(`Pickup OTP verified! Heading to ${del.recipient_name}.`);
      await onRefresh();
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : "Invalid pickup OTP");
    }
  };

  const handleMarkDelivered = async (del: Delivery) => {
    const raw = (dropoffOtpInputs[del.id] || "").trim().toUpperCase();
    const hasCustomDropoffOtp = Boolean(del.dropoff_otp && del.dropoff_otp !== "DR-0000");
    const code = raw
      ? /^\d{4}$/.test(raw)
        ? `DR-${raw}`
        : raw
      : undefined;
    if (hasCustomDropoffOtp && !code) {
      onToast("Enter the 4-digit Drop-off OTP from the Recipient to confirm delivery.");
      return;
    }
    try {
      await api.confirmDelivery(
        del.id,
        del.quantity_claimed,
        5,
        `Delivered safely by Volunteer ${riderName}`,
        undefined,
        code
      );
      onToast(`Drop-off verified! ${del.quantity_claimed} portions delivered (+50 pts)!`);
      await onRefresh();
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : "Invalid drop-off OTP");
    }
  };

  return (
    <div className="space-y-6">
      {/* Rider Profile, Vehicle Type & Rescue Points Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-3.5">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-600 text-white shadow">
            <Bike className="h-6 w-6" />
          </span>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-600">
              Verified Volunteer Courier
            </p>
            <p className="text-base font-extrabold text-slate-900">{volunteer.name}</p>
            <p className="text-xs text-slate-500">
              {volunteer.phone} • {volunteer.email}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* 2. Vehicle Capacity Selector */}
          <select
            value={vehicle}
            onChange={(e) => setVehicle(e.target.value as VehicleType)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-800 focus:border-emerald-500 focus:outline-none"
          >
            {(Object.keys(VEHICLE_CAPACITY) as VehicleType[]).map((v) => (
              <option key={v} value={v}>
                {VEHICLE_CAPACITY[v].label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setOnlyFitsVehicle((v) => !v)}
            className={`rounded-xl border px-3 py-2 text-xs font-bold transition ${
              onlyFitsVehicle
                ? "border-emerald-600 bg-emerald-50 text-emerald-700"
                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            {onlyFitsVehicle ? "Showing Fits Vehicle" : "Filter by Capacity"}
          </button>

          <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5">
            <IndianRupee className="h-3.5 w-3.5 text-emerald-600" />
            <input
              value={currentUpiId}
              onChange={(e) => setCurrentUpiId(e.target.value)}
              placeholder="Your UPI ID (e.g., name@oksbi)"
              className="w-36 bg-transparent text-xs font-semibold text-slate-800 focus:outline-none"
            />
            <button
              type="button"
              onClick={handleSaveUpi}
              className="rounded-lg bg-emerald-600 px-2 py-1 text-[10px] font-bold text-white hover:bg-emerald-700"
            >
              Save UPI
            </button>
          </div>

          <button
            type="button"
            onClick={onSwitchVolunteer}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            Switch Volunteer
          </button>

          <div className="flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-2">
            <Award className="h-6 w-6 text-amber-600" />
            <div>
              <p className="text-[11px] font-semibold text-amber-800">Rescue Points</p>
              <p className="text-lg font-extrabold text-amber-900">{rescuePoints} pts</p>
            </div>
          </div>
        </div>
      </div>

      {/* Pending Receiver Payment Confirmations (Visible even after delivery is marked completed) */}
      {pendingPayments.length > 0 && (
        <div className="rounded-2xl border-2 border-blue-300 bg-blue-50/90 p-5 shadow-sm space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <IndianRupee className="h-5 w-5 text-blue-700" />
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-blue-900">
                Payment Confirmations Required ({pendingPayments.length})
              </h3>
            </div>
            <span className="text-xs font-semibold text-blue-700">
              Verify you received the amount and click Confirm
            </span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {pendingPayments.map((del) => {
              const fee = Math.round(
                del.rider_fee_inr && del.rider_fee_inr > 0
                  ? del.rider_fee_inr
                  : 25 + del.est_distance_km * 8
              );
              const isCash = del.utr_number === "CASH";
              return (
                <div
                  key={del.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200 bg-white p-3.5 text-xs shadow-sm"
                >
                  <div>
                    <p className="font-bold text-slate-900">
                      {del.food_name} • ₹{fee}
                    </p>
                    <p className="text-slate-600">
                      Paid by: <strong>{del.recipient_name}</strong>
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] font-bold text-blue-700">
                      {isCash ? "Method: Cash on Handover" : `UPI Ref / UTR: ${del.utr_number}`}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      handleConfirmPaid(del, isCash ? "paid_cash" : "paid_upi")
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-700"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    Confirm Payment Received
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Multi-Stop Pooled Route Banner */}
      {pooledSavings && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-blue-200 bg-blue-50 px-5 py-3 text-xs font-semibold text-blue-900 shadow-sm">
          <div className="flex items-center gap-2">
            <Route className="h-4 w-4 text-blue-600" />
            <span>
              <strong>Pooled Multi-Stop Route Active ({pooledDeliveries.length} pickups):</strong>{" "}
              Estimated savings of ~{pooledSavings.savedKm} km &amp; ₹{pooledSavings.savedFuelInr} fuel vs. separate trips!
            </span>
          </div>
          <button
            type="button"
            onClick={() => setPooledIds([])}
            className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-blue-700 shadow-sm"
          >
            Clear Pool
          </button>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-6">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500">
              Food Deliveries Ready ({readyRuns.length} • Urgent First)
            </h3>
            <span className="text-[11px] font-medium text-slate-500">
              Check 2+ to pool route
            </span>
          </div>

          {readyRuns.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
              No pending deliveries match your filter right now.
            </div>
          ) : (
            readyRuns.map((del) => {
              const don = donations.find((x) => x.id === del.donation_id);
              const minsLeft = don
                ? Math.floor((new Date(don.pickup_deadline).getTime() - Date.now()) / 60000)
                : 999;
              const isUrgent = minsLeft > 0 && minsLeft <= 60;
              const fits = del.quantity_claimed <= maxCap;
              const isPooled = pooledIds.includes(del.id);

              return (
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
                    <div className="flex items-start gap-2.5">
                      <input
                        type="checkbox"
                        checked={isPooled}
                        onClick={(e) => e.stopPropagation()}
                        onChange={() => togglePool(del.id)}
                        className="mt-1 h-4 w-4 rounded text-blue-600"
                        title="Add to multi-stop pooled route"
                      />
                      {don && (
                        <img
                          src={getFoodImage(don)}
                          alt={del.food_name}
                          className="h-12 w-12 shrink-0 rounded-xl object-cover border border-slate-100"
                        />
                      )}
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="font-bold text-slate-900">{del.food_name}</p>
                          {del.transport_mode === "volunteer_courier" && !del.volunteer_name && (
                            <span className="animate-pulse rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-extrabold text-white">
                              Needs Rider Urgently
                            </span>
                          )}
                          {isUrgent && (
                            <span className="inline-flex items-center gap-0.5 animate-pulse rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-bold text-white">
                              <Clock className="h-3 w-3" /> Urgent (&lt;1h)
                            </span>
                          )}
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              fits
                                ? "bg-emerald-100 text-emerald-700"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {fits ? `Fits ${vehicle}` : "Needs Auto/Van"}
                          </span>
                        </div>
                        <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-600">
                          <MapPin className="h-3.5 w-3.5 text-emerald-600" />
                          {del.donor_name} → {del.recipient_name}
                        </p>
                        <p className="mt-0.5 flex flex-wrap items-center gap-2 text-xs font-medium text-emerald-700">
                          <span className="inline-flex items-center gap-1">
                            <Navigation className="h-3 w-3" />
                            ~{del.est_distance_km} km • ~{del.est_travel_minutes} mins •{" "}
                            {del.quantity_claimed} portions
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-extrabold text-amber-900">
                            <IndianRupee className="h-3 w-3" />
                            Earn ₹
                            {Math.round(
                              del.rider_fee_inr && del.rider_fee_inr > 0
                                ? del.rider_fee_inr
                                : 25 + del.est_distance_km * 8
                            )}{" "}
                            ({del.rider_payer === "recipient" ? "Recipient Pays" : "Recipient Pays"})
                          </span>
                          {del.payment_status === "paid_upi" || del.payment_status === "paid_cash" ? (
                            <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                              {del.payment_status === "paid_upi"
                                ? `Confirmed UPI ✓${del.utr_number ? ` (${del.utr_number})` : ""}`
                                : "Confirmed Cash ✓"}
                            </span>
                          ) : del.payment_status === "payer_submitted" ? (
                            <span className="inline-flex items-center gap-1 rounded-lg border border-blue-300 bg-blue-50 px-2 py-0.5">
                              <span className="text-[10px] font-extrabold text-blue-800">
                                Payer Sent ({del.utr_number || "Paid"}):
                              </span>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleConfirmPaid(
                                    del,
                                    del.utr_number === "CASH" ? "paid_cash" : "paid_upi"
                                  );
                                }}
                                className="rounded bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white hover:bg-emerald-700"
                              >
                                Confirm Received ✓
                              </button>
                            </span>
                          ) : del.status === "reserved" ? (
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                              Pay after Pickup
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleConfirmPaid(del, "paid_upi");
                                }}
                                className="rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 hover:bg-emerald-100"
                              >
                                Confirm Paid (UPI)
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleConfirmPaid(del, "paid_cash");
                                }}
                                className="inline-flex items-center gap-0.5 rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-bold text-slate-700 hover:bg-slate-50"
                              >
                                <Banknote className="h-3 w-3" /> Cash
                              </button>
                            </span>
                          )}
                        </p>
                      </div>
                    </div>

                    <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold uppercase text-slate-700">
                      {del.status.replace("_", " ")}
                    </span>
                  </div>

                  {/* Contact Both Donor & Recipient + 3-Step Delivery Buttons */}
                  <div
                    className="space-y-2.5 border-t border-slate-100 pt-3"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-600">Donor:</span>
                        <ContactActions
                          phone={del.donor_phone}
                          label={del.donor_name}
                          foodName={del.food_name}
                          compact
                        />
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-600">Recipient:</span>
                        <ContactActions
                          phone={del.recipient_phone}
                          label={del.recipient_name}
                          foodName={del.food_name}
                          compact
                        />
                      </div>
                      <a
                        href={`https://www.google.com/maps/dir/?api=1&${
                          livePos ? `origin=${livePos.lat},${livePos.lng}&` : ""
                        }destination=${
                          del.status === "reserved"
                            ? `${del.donor_lat},${del.donor_lng}`
                            : `${del.recipient_lat},${del.recipient_lng}`
                        }&travelmode=driving`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 font-bold text-blue-700 hover:bg-blue-100"
                      >
                        <Navigation className="h-3 w-3" />
                        {del.status === "reserved" ? "Navigate to Donor" : "Navigate to Recipient"}
                      </a>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      {!del.volunteer_name ? (
                        <button
                          onClick={() => handleAcceptRun(del)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                        >
                          <Bike className="h-3.5 w-3.5" />
                          1. Accept Run (+50 pts)
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-xl bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Rider: {del.volunteer_name}
                        </span>
                      )}

                      <div className="flex flex-wrap items-center gap-2">
                        {del.status === "reserved" && (
                          <div className="inline-flex items-center gap-1 rounded-xl border border-blue-200 bg-blue-50/70 p-1">
                            <input
                              value={pickupOtpInputs[del.id] ?? ""}
                              onChange={(e) =>
                                setPickupOtpInputs((prev) => ({
                                  ...prev,
                                  [del.id]: e.target.value,
                                }))
                              }
                              placeholder="Pickup OTP (4 digits)"
                              className="w-32 rounded-lg border border-blue-200 bg-white px-2 py-1 text-[11px] font-semibold focus:border-blue-500 focus:outline-none"
                            />
                            <button
                              onClick={() => handleMarkPickedUp(del)}
                              className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1 text-xs font-bold text-white hover:bg-blue-700"
                            >
                              <Truck className="h-3.5 w-3.5" />
                              2. Verify Pickup
                            </button>
                          </div>
                        )}
                        <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
                          {del.dropoff_otp && del.dropoff_otp !== "DR-0000" && (
                            <input
                              value={dropoffOtpInputs[del.id] ?? ""}
                              onChange={(e) =>
                                setDropoffOtpInputs((prev) => ({
                                  ...prev,
                                  [del.id]: e.target.value,
                                }))
                              }
                              placeholder="Drop OTP (4 digits)"
                              className="w-32 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold focus:border-emerald-500 focus:outline-none"
                            />
                          )}
                          <button
                            onClick={() => handleMarkDelivered(del)}
                            className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-bold text-white hover:bg-slate-800"
                          >
                            <PackageCheck className="h-3.5 w-3.5" />
                            3. Mark Delivered (+50 pts)
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}

          {/* Completed Runs & Payout Status */}
          {completedRuns.length > 0 && (
            <div className="pt-2 space-y-2.5">
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500">
                Completed Deliveries &amp; Payouts ({completedRuns.length})
              </h3>
              {completedRuns.map((del) => {
                const fee = Math.round(
                  del.rider_fee_inr && del.rider_fee_inr > 0
                    ? del.rider_fee_inr
                    : 25 + del.est_distance_km * 8
                );
                return (
                  <div
                    key={del.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-3.5 text-xs shadow-sm"
                  >
                    <div>
                      <p className="font-bold text-slate-900">
                        {del.food_name} • ₹{fee}
                      </p>
                      <p className="text-slate-600">
                        {del.donor_name} → {del.recipient_name} •{" "}
                        <strong>{del.est_distance_km} km</strong> (
                        {del.distance_mode === "round_trip" ? "Round Trip" : "One-Way"}) • Rate: ₹
                        {del.payment_rate_per_km ?? 10}/km
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Status:{" "}
                        <strong className="uppercase">{del.payment_status || "Eligible"}</strong>
                        {del.payment_eligible_at &&
                          ` • Eligible since ${new Date(del.payment_eligible_at).toLocaleTimeString()}`}
                      </p>
                    </div>
                    {del.payment_status === "Paid" ||
                    del.payment_status === "paid_upi" ||
                    del.payment_status === "paid_cash" ? (
                      <span className="rounded-full bg-emerald-100 px-3 py-1 text-[11px] font-bold text-emerald-800">
                        {del.payment_status === "paid_upi"
                          ? `Confirmed UPI ✓${del.utr_number ? ` (${del.utr_number})` : ""}`
                          : "Confirmed Cash ✓"}
                      </span>
                    ) : del.payment_status === "payer_submitted" ? (
                      <button
                        type="button"
                        onClick={() =>
                          handleConfirmPaid(
                            del,
                            del.utr_number === "CASH" ? "paid_cash" : "paid_upi"
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Confirm Received ({del.utr_number || "Paid"})
                      </button>
                    ) : (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleConfirmPaid(del, "paid_upi")}
                          className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700 hover:bg-emerald-100"
                        >
                          Confirm Paid (UPI)
                        </button>
                        <button
                          type="button"
                          onClick={() => handleConfirmPaid(del, "paid_cash")}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-50"
                        >
                          Cash
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="space-y-3 lg:col-span-6">
          {/* Live Moving Vehicle Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
            <div className="text-xs">
              <p className="font-bold text-slate-900">
                Live Vehicle Tracker ({vehicle.toUpperCase()})
              </p>
              <p className="text-[11px] text-slate-500">
                {gpsEnabled
                  ? "Tracking your real GPS location..."
                  : simulating
                  ? "Moving along shortest road route..."
                  : "Enable GPS or Simulate Ride to watch your vehicle move"}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setSimulating(false);
                  if (!gpsEnabled) {
                    if (!("geolocation" in navigator)) {
                      onToast("Geolocation is not supported by your browser.");
                      return;
                    }
                    onToast("Requesting phone GPS...");
                    navigator.geolocation.getCurrentPosition(
                      (pos) => {
                        setLivePos({
                          lat: pos.coords.latitude,
                          lng: pos.coords.longitude,
                        });
                      },
                      () => {},
                      { enableHighAccuracy: false, maximumAge: 15000, timeout: 10000 }
                    );
                    setGpsEnabled(true);
                  } else {
                    setGpsEnabled(false);
                  }
                }}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                  gpsEnabled
                    ? "bg-emerald-600 text-white"
                    : "border border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                }`}
              >
                <LocateFixed className="h-3.5 w-3.5" />
                {gpsEnabled ? "GPS Active" : "Use My Live GPS"}
              </button>

              <button
                type="button"
                onClick={() => {
                  setGpsEnabled(false);
                  setSimulating((v) => !v);
                }}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                  simulating
                    ? "bg-rose-600 text-white"
                    : "bg-slate-900 text-white hover:bg-slate-800"
                }`}
              >
                {simulating ? (
                  <>
                    <Square className="h-3 w-3" /> Stop Simulation
                  </>
                ) : (
                  <>
                    <Play className="h-3 w-3" /> Simulate Live Ride
                  </>
                )}
              </button>
            </div>
          </div>

          <DualMapView
            organizations={allOrgs}
            multiStops={multiStops}
            onRouteCoords={handleRouteCoords}
            liveVehicle={
              livePos
                ? {
                    lat: livePos.lat,
                    lng: livePos.lng,
                    vehicle,
                    label: `${volunteer.name} (${vehicle.toUpperCase()})`,
                  }
                : null
            }
            selectedOrigin={
              !multiStops && selectedDelivery
                ? {
                    lat: selectedDelivery.donor_lat,
                    lng: selectedDelivery.donor_lng,
                    label: selectedDelivery.donor_name,
                  }
                : null
            }
            selectedDestination={
              !multiStops && selectedDelivery
                ? {
                    lat: selectedDelivery.recipient_lat,
                    lng: selectedDelivery.recipient_lng,
                    label: selectedDelivery.recipient_name,
                  }
                : null
            }
            routeSummary={
              !multiStops && selectedDelivery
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
