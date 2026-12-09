import { MessageSquare, Phone, Send } from "lucide-react";

interface ContactActionsProps {
  phone: string;
  label?: string;
  foodName?: string;
  pickupOtp?: string;
  compact?: boolean;
}

export function ContactActions({
  phone,
  label,
  foodName,
  pickupOtp,
  compact = false,
}: ContactActionsProps) {
  const cleanPhone = phone.replace(/[^\d+]/g, "");
  const waNumber = cleanPhone.replace("+", "");
  const msgText = encodeURIComponent(
    `Hi${label ? ` ${label}` : ""}, contacting via Anna Sethu regarding "${
      foodName || "surplus food pickup"
    }"${pickupOtp ? ` (Pickup OTP: ${pickupOtp})` : ""}.`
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
