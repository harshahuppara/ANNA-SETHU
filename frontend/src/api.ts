import type {
  Delivery,
  Donation,
  FoodCategory,
  ImpactAnalytics,
  Incident,
  MatchRecommendation,
  Organization,
  OrgRole,
  TransportMode,
} from "./types";

const BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000";

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: "Request failed" }));
    throw new Error(err.detail || `HTTP ${res.status}`);
  }
  return res.json();
}

export const api = {
  health: () => request<{ status: string }>("/health"),
  sendOtp: (phone: string) =>
    request<{ demo_otp: string; message: string }>("/auth/send-otp", {
      method: "POST",
      body: JSON.stringify({ phone }),
    }),
  verifyOtp: (phone: string, otp: string) =>
    request<{ verified: boolean }>("/auth/verify-otp", {
      method: "POST",
      body: JSON.stringify({ phone, otp }),
    }),
  sendEmailOtp: (email: string) =>
    request<{ sent: boolean; email: string; message: string }>("/auth/send-email-otp", {
      method: "POST",
      body: JSON.stringify({ email }),
    }),
  verifyEmailOtp: (email: string, otp: string) =>
    request<{ verified: boolean; email: string }>("/auth/verify-email-otp", {
      method: "POST",
      body: JSON.stringify({ email, otp }),
    }),
  getOrganizations: (role?: OrgRole) =>
    request<Organization[]>(role ? `/organizations?role=${role}` : "/organizations"),
  registerOrganization: (payload: {
    name: string;
    role: OrgRole;
    org_type: string;
    address: string;
    city: string;
    latitude: number;
    longitude: number;
    contact_phone: string;
    email?: string;
    avatar_url?: string;
    pickup_capable: boolean;
  }) =>
    request<Organization>("/organizations/register", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  getDonations: () => request<Donation[]>("/donations"),
  createDonation: (payload: {
    donor_id: string;
    food_name: string;
    category: FoodCategory;
    total_quantity: number;
    hours_since_prep?: number;
    pickup_deadline: string;
    storage_instructions: string;
    image_url?: string;
    contact_phone?: string;
    is_discounted_sale?: boolean;
    price_inr?: number;
    allergens?: string;
  }) =>
    request<Donation>("/donations", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  reviewDonation: (id: string, approved: boolean, reviewer_notes = "Verified via demo safety checklist") =>
    request<Donation>(`/donations/${id}/review`, {
      method: "POST",
      body: JSON.stringify({
        approved,
        hygiene_checked: true,
        temperature_checked: true,
        packaging_checked: true,
        reviewer_notes,
      }),
    }),
  cancelDonation: (id: string) =>
    request<Donation>(`/donations/${id}/cancel`, { method: "POST" }),
  getMatches: (donationId: string) =>
    request<MatchRecommendation[]>(`/donations/${donationId}/matches`),
  claimDonation: (
    donationId: string,
    payload: {
      recipient_id: string;
      quantity_claimed: number;
      beneficiaries_count: number;
      transport_mode: TransportMode;
    }
  ) =>
    request<Delivery>(`/donations/${donationId}/claim`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  getDeliveries: () => request<Delivery[]>("/deliveries"),
  verifyPickupOtp: (deliveryId: string, otp: string) =>
    request<Delivery>(`/deliveries/${deliveryId}/pickup`, {
      method: "POST",
      body: JSON.stringify({ otp }),
    }),
  confirmDelivery: (
    deliveryId: string,
    portions_confirmed: number,
    rating?: number,
    gratitude_note?: string
  ) =>
    request<Delivery>(`/deliveries/${deliveryId}/confirm`, {
      method: "POST",
      body: JSON.stringify({ portions_confirmed, rating, gratitude_note }),
    }),
  getIncidents: () => request<Incident[]>("/incidents"),
  reportIncident: (payload: {
    delivery_id?: string;
    donation_id?: string;
    reported_by: string;
    reason: string;
    notes: string;
  }) =>
    request<Incident>("/incidents", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  getImpact: () => request<ImpactAnalytics>("/analytics/impact"),
  aiAssistDonation: (hint: string, image_name?: string, image_base64?: string) =>
    request<{
      suggested_food_name: string;
      suggested_category: FoodCategory;
      suggested_portions: number;
      suggested_storage: string;
      suggested_allergens: string;
      source: string;
    }>("/ai/assist-donation", {
      method: "POST",
      body: JSON.stringify({ hint, image_name, image_base64 }),
    }),
  assignVolunteer: (deliveryId: string, volunteerName: string) =>
    request<Delivery>(
      `/deliveries/${deliveryId}/assign-volunteer?volunteer_name=${encodeURIComponent(
        volunteerName
      )}`,
      { method: "POST" }
    ),
};
