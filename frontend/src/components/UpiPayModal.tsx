import { useState } from "react";
import { Banknote, CheckCircle2, Copy, IndianRupee, QrCode, Smartphone, X } from "lucide-react";
import { api } from "../api";
import type { Delivery, Donation } from "../types";

interface UpiPayModalProps {
  delivery: Delivery;
  donation?: Donation;
  onClose: () => void;
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
}

export function UpiPayModal({
  delivery,
  donation,
  onClose,
  onRefresh,
  onToast,
}: UpiPayModalProps) {
  const [qrFailed, setQrFailed] = useState(false);
  const [utrRef, setUtrRef] = useState("");
  const [saving, setSaving] = useState(false);

  const riderFee = Math.round(
    delivery.rider_fee_inr && delivery.rider_fee_inr > 0
      ? delivery.rider_fee_inr
      : 25 + delivery.est_distance_km * 8
  );
  const foodCost =
    donation?.is_discounted_sale && donation.price_inr > 0
      ? Math.round(donation.price_inr * delivery.quantity_claimed)
      : 0;
  const upiId = delivery.volunteer_upi_id?.trim() || "";
  const riderName = delivery.volunteer_name || "Anna Sethu Volunteer";
  const upiUri = upiId
    ? `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(
        riderName
      )}&am=${riderFee}&cu=INR&tn=${encodeURIComponent(
        `Anna Sethu Delivery ${delivery.food_name}`
      )}`
    : "";

  const qrSrc = upiUri
    ? `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(
        upiUri
      )}`
    : "";

  const handleSubmitPayment = async (isCash: boolean) => {
    if (!isCash && utrRef.trim().length < 4) {
      onToast("Please enter at least the last 4 digits of your UPI Transaction / UTR ID.");
      return;
    }
    setSaving(true);
    try {
      await api.markDeliveryPaid(
        delivery.id,
        "payer_submitted",
        isCash ? "CASH" : utrRef.trim()
      );
      onToast(
        isCash
          ? `Submitted Cash payment of ₹${riderFee}. Waiting for Volunteer confirmation.`
          : `Submitted UPI Ref (${utrRef.trim()}). Waiting for Volunteer to confirm receipt.`
      );
      await onRefresh();
      onClose();
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : "Could not submit payment");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md overflow-hidden rounded-3xl bg-white shadow-2xl">
        <div className="flex items-center justify-between bg-emerald-700 px-5 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/20">
              <IndianRupee className="h-5 w-5" />
            </span>
            <div>
              <h3 className="text-sm font-extrabold">Pay Volunteer Rider • ₹{riderFee}</h3>
              <p className="text-[11px] text-emerald-100">
                {delivery.food_name} ({delivery.est_distance_km} km)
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

        <div className="space-y-4 p-5 text-xs">
          {/* Split View: Food Cost vs Rider Delivery Fee */}
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3.5 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-600">Food Amount</span>
              <span className="font-bold text-slate-900">
                {foodCost > 0
                  ? `₹${foodCost} (₹${donation?.price_inr} × ${delivery.quantity_claimed})`
                  : "FREE (₹0)"}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-600">Rider Delivery Fee</span>
              <span className="font-bold text-amber-800">
                ₹{riderFee} (₹25 base + ₹8/km × {delivery.est_distance_km} km)
              </span>
            </div>
            <div className="flex items-center justify-between border-t border-emerald-200/70 pt-1.5">
              <span className="font-semibold text-slate-600">Rider &amp; Payer</span>
              <span className="font-bold text-slate-900">
                {riderName} •{" "}
                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-800">
                  {delivery.rider_payer === "recipient" ? "Recipient Pays" : "Donor Pays"}
                </span>
              </span>
            </div>
          </div>

          {upiId ? (
            <div className="flex flex-col items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-center">
              {!qrFailed && qrSrc ? (
                <img
                  src={qrSrc}
                  alt="UPI QR Code"
                  onError={() => setQrFailed(true)}
                  className="h-44 w-44 rounded-xl border border-slate-200 bg-white p-2 shadow-sm"
                />
              ) : (
                <div className="flex h-36 w-36 flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white text-slate-500">
                  <QrCode className="h-8 w-8 mb-1 text-emerald-600" />
                  <span className="text-[11px]">Use UPI ID below</span>
                </div>
              )}

              <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-1.5">
                <span className="font-mono text-xs font-bold text-slate-800">{upiId}</span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(upiId);
                    onToast("UPI ID copied!");
                  }}
                  className="rounded-lg bg-slate-100 p-1 text-slate-600 hover:bg-slate-200"
                  title="Copy UPI ID"
                >
                  <Copy className="h-3.5 w-3.5" />
                </button>
              </div>

              <a
                href={upiUri}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 shadow-sm"
              >
                <Smartphone className="h-4 w-4" />
                Pay ₹{riderFee} via UPI App (GPay / PhonePe)
              </a>
            </div>
          ) : (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-center text-amber-900">
              <p className="font-bold">Cash on Handover</p>
              <p className="mt-1 text-[11px]">
                This volunteer has not added a UPI ID yet. Please pay{" "}
                <strong>₹{riderFee}</strong> in cash upon handover.
              </p>
            </div>
          )}

          {/* 2-Step Verification: UTR Reference + Submit */}
          <div className="border-t border-slate-100 pt-3 space-y-2.5">
            {upiId && (
              <div>
                <label className="mb-1 block text-[11px] font-bold text-slate-700">
                  UPI Transaction / UTR Reference (Last 4–12 digits)
                </label>
                <input
                  value={utrRef}
                  onChange={(e) => setUtrRef(e.target.value)}
                  placeholder="e.g., 432198765432 or last 4 digits"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-mono focus:border-emerald-500 focus:outline-none"
                />
              </div>
            )}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={saving || !upiId}
                onClick={() => handleSubmitPayment(false)}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 py-2.5 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-40"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Submit UPI Paid
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSubmitPayment(true)}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white py-2.5 text-xs font-bold text-slate-800 hover:bg-slate-50 disabled:opacity-50"
              >
                <Banknote className="h-3.5 w-3.5 text-emerald-600" />
                Paid Cash
              </button>
            </div>
            <p className="text-center text-[10px] text-slate-500">
              After you submit, the Volunteer confirms receipt on their dashboard.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
