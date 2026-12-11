import { MessageSquare, Phone, Send, Share2 } from "lucide-react";
import type { Donation } from "../types";

interface ContactActionsProps {
  phone: string;
  label?: string;
  foodName?: string;
  compact?: boolean;
}

export function ContactActions({
  phone,
  label,
  foodName,
  compact = false,
}: ContactActionsProps) {
  const cleanPhone = phone.replace(/[^\d+]/g, "");
  const waNumber = cleanPhone.replace("+", "");
  const msgText = encodeURIComponent(
    `Hi${label ? ` ${label}` : ""}, contacting via Anna Sethu regarding "${
      foodName || "surplus food pickup"
    }".`
  );

  return (
    <div className="flex flex-wrap items-center gap-2">
      <a
        href={`tel:${cleanPhone}`}
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700 transition"
        title={`Call ${phone}`}
      >
        <Phone className="h-3.5 w-3.5 text-emerald-600" />
        {!compact && <span>Call</span>}
      </a>

      <a
        href={`https://wa.me/${waNumber}?text=${msgText}`}
        target="_blank"
        rel="noreferrer"
        className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-100 transition"
        title={`WhatsApp ${phone}`}
      >
        <Send className="h-3.5 w-3.5" />
        {!compact && <span>WhatsApp</span>}
      </a>

      <a
        href={`sms:${cleanPhone}?body=${msgText}`}
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700 transition"
        title={`SMS ${phone}`}
      >
        <MessageSquare className="h-3.5 w-3.5 text-sky-600" />
        {!compact && <span>Message</span>}
      </a>
    </div>
  );
}

export function ShareAlertButton({ donation }: { donation: Donation }) {
  const priceText =
    donation.is_discounted_sale && donation.price_inr > 0
      ? `Low Price: Rs.${donation.price_inr}/portion`
      : "FREE Donation";
  const siteUrl = typeof window !== "undefined" ? window.location.origin : "";
  const broadcast = encodeURIComponent(
    `*ANNA SETHU SURPLUS FOOD ALERT*\n` +
      `Food: ${donation.food_name}\n` +
      `Available: ${donation.remaining_quantity} portions (${priceText})\n` +
      `From: ${donation.donor_name}\n` +
      `Address: ${donation.donor_address}\n` +
      `Contact: ${donation.contact_phone}\n` +
      `Claim here: ${siteUrl}`
  );

  return (
    <a
      href={`https://wa.me/?text=${broadcast}`}
      target="_blank"
      rel="noreferrer"
      className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100 transition"
      title="Broadcast this food alert to a WhatsApp group"
    >
      <Share2 className="h-3.5 w-3.5 text-emerald-600" />
      Share Food Alert
    </a>
  );
}
