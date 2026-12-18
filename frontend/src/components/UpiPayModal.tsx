import { useState } from "react";
import { Banknote, CheckCircle2, Copy, IndianRupee, QrCode, Smartphone, X } from "lucide-react";
import { api } from "../api";
import type { Delivery } from "../types";

interface UpiPayModalProps {
  delivery: Delivery;
  onClose: () => void;
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
}

export function UpiPayModal({
  delivery,
  onClose,
  onRefresh,
  onToast,
}: UpiPayModalProps) {
  const [qrFailed, setQrFailed] = useState(false);
  const [saving, setSaving] = useState(false);

  const amount = Math.round(
    delivery.rider_fee_inr && delivery.rider_fee_inr > 0
      ? delivery.rider_fee_inr
      : 25 + delivery.est_distance_km * 8
  );
  const upiId = delivery.volunteer_upi_id?.trim() || "";
  const riderName = delivery.volunteer_name || "Anna Sethu Volunteer";
  const upiUri = upiId
    ? `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(
        riderName
      )}&am=${amount}&cu=INR&tn=${encodeURIComponent(
        `Anna Sethu Delivery ${delivery.food_name}`
      )}`
    : "";

  const qrSrc = upiUri
    ? `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(
        upiUri
      )}`
    : "";

  const handleMarkPaid = async (method: "paid_upi" | "paid_cash") => {
    setSaving(true);
    try {
      await api.markDeliveryPaid(delivery.id, method);
      onToast(
        method === "paid_upi"
          ? `Marked ₹${amount} as Paid via UPI!`
          : `Marked ₹${amount} as Paid in Cash!`
      );
      await onRefresh();
      onClose();
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : "Could not update payment status");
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
              <h3 className="text-sm font-extrabold">Pay Volunteer Rider • ₹{amount}</h3>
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
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3.5 space-y-1">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-600">Rider Name</span>
              <span className="font-bold text-slate-900">{riderName}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-600">Fee Breakdown</span>
              <span className="font-bold text-slate-900">
                ₹25 base + ₹8/km ({delivery.est_distance_km} km) = ₹{amount}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-600">Assigned Payer</span>
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-800">
                {delivery.rider_payer === "recipient" ? "Recipient Pays" : "Donor Pays"}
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
                Pay ₹{amount} via UPI App (GPay / PhonePe)
              </a>
            </div>
          ) : (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-center text-amber-900">
              <p className="font-bold">Cash on Handover</p>
              <p className="mt-1 text-[11px]">
                This volunteer did not add a UPI ID. Please pay <strong>₹{amount}</strong> in cash upon handover.
              </p>
            </div>
          )}

          <div className="border-t border-slate-100 pt-3 space-y-2">
            <p className="text-[11px] font-semibold text-slate-500 text-center">
              After paying, confirm below so the rider &amp; records are updated:
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => handleMarkPaid("paid_upi")}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 py-2 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Paid via UPI
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => handleMarkPaid("paid_cash")}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 disabled:opacity-50"
              >
                <Banknote className="h-3.5 w-3.5 text-emerald-600" />
                Paid Cash
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
