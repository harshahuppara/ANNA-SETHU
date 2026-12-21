import type {
  AccountStatus,
  Delivery,
  Donation,
  FoodCategory,
  ImpactAnalytics,
  Incident,
  MatchRecommendation,
  Organization,
  OrgRole,
  PaymentConfig,
  RecipientNeed,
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
    representative_name?: string;
    legal_structure?: string;
    license_id?: string;
    darpan_id?: string;
    registration_certificate_url?: string;
    username?: string;
    password?: string;
    avatar_url?: string;
    pickup_capable: boolean;
  }) =>
    request<Organization>("/organizations/register", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  loginOrganization: (payload: { username: string; password: string; role?: OrgRole }) =>
    request<Organization>("/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  resetPassword: (payload: {
    email: string;
    otp: string;
    new_password: string;
    role?: OrgRole;
  }) =>
    request<{ reset: boolean; username?: string | null; message: string }>(
      "/auth/reset-password",
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    ),
  reviewRegistration: (orgId: string, account_status: AccountStatus, notes?: string) =>
    request<Organization>(`/organizations/${orgId}/review-registration`, {
      method: "POST",
      body: JSON.stringify({ account_status, notes }),
    }),
  adminLogin: (passcode: string) =>
    request<{ authenticated: boolean }>("/admin/login", {
      method: "POST",
      body: JSON.stringify({ passcode }),
    }),
  verifyOrganization: (orgId: string, verified: boolean) =>
    request<Organization>(`/organizations/${orgId}/verify?verified=${verified}`, {
      method: "POST",
    }),
  getDonations: () => request<Donation[]>("/donations"),
  createDonation: (payload: {
    donor_id: string;
    food_name: string;
    category: FoodCategory;
    total_quantity: number;
    quantity_unit?: string;
    hours_since_prep?: number;
    pickup_deadline: string;
    storage_instructions: string;
    image_url?: string;
    contact_phone?: string;
    is_discounted_sale?: boolean;
    price_inr?: number;
    allergens?: string;
    container_policy?: string;
    need_volunteer?: boolean;
    rider_payer?: "donor" | "recipient";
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
      need_volunteer?: boolean;
      rider_payer?: "donor" | "recipient";
    }
  ) =>
    request<Delivery>(`/donations/${donationId}/claim`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  getDeliveries: () => request<Delivery[]>("/deliveries"),
  approveDeliveryRequest: (deliveryId: string) =>
    request<Delivery>(`/deliveries/${deliveryId}/approve`, {
      method: "POST",
    }),
  rejectDeliveryRequest: (deliveryId: string, reason = "Declined by donor") =>
    request<Delivery>(`/deliveries/${deliveryId}/reject`, {
      method: "POST",
      body: JSON.stringify({ reason }),
    }),
  verifyPickupOtp: (deliveryId: string, otp: string) =>
    request<Delivery>(`/deliveries/${deliveryId}/pickup`, {
      method: "POST",
      body: JSON.stringify({ otp }),
    }),
  confirmDelivery: (
    deliveryId: string,
    portions_confirmed: number,
    rating?: number,
    gratitude_note?: string,
    served_photo_url?: string,
    dropoff_otp?: string
  ) =>
    request<Delivery>(`/deliveries/${deliveryId}/confirm`, {
      method: "POST",
      body: JSON.stringify({
        portions_confirmed,
        rating,
        gratitude_note,
        served_photo_url,
        dropoff_otp,
      }),
    }),
  getNeeds: () => request<RecipientNeed[]>("/needs"),
  createNeed: (payload: {
    recipient_id: string;
    category_preference?: FoodCategory | null;
    quantity_needed: number;
    beneficiaries_count: number;
    urgency_level: number;
    needed_by: string;
    pickup_capable: boolean;
  }) =>
    request<RecipientNeed>("/needs", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  getIncidents: () => request<Incident[]>("/incidents"),
  reportIncident: (payload: {
    delivery_id?: string;
    donation_id?: string;
    recipient_id?: string;
    reported_by: string;
    reporter_role?: string;
    issue_category?: string;
    reason: string;
    notes: string;
    evidence_photos?: string[];
    location_address?: string;
  }) =>
    request<Incident>("/incidents", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateIncidentStatus: (
    incidentId: string,
    complaint_status: string,
    resolution_notes?: string
  ) =>
    request<Incident>(`/incidents/${incidentId}/status`, {
      method: "POST",
      body: JSON.stringify({ complaint_status, resolution_notes }),
    }),
  resolveIncident: (incidentId: string, resolution_notes: string) =>
    request<Incident>(`/incidents/${incidentId}/resolve`, {
      method: "POST",
      body: JSON.stringify({ resolution_notes }),
    }),
  cleanupExpiredDonations: () =>
    request<{ cleaned_count: number; message: string }>("/donations/cleanup-expired", {
      method: "POST",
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
  assignVolunteer: (deliveryId: string, volunteerName: string, volunteerUpiId = "") =>
    request<Delivery>(
      `/deliveries/${deliveryId}/assign-volunteer?volunteer_name=${encodeURIComponent(
        volunteerName
      )}&volunteer_upi_id=${encodeURIComponent(volunteerUpiId)}`,
      { method: "POST" }
    ),
  updateDeliveryVolunteerUpi: (deliveryId: string, upiId: string) =>
    request<Delivery>(
      `/deliveries/${deliveryId}/volunteer-upi?upi_id=${encodeURIComponent(upiId)}`,
      { method: "POST" }
    ),
  getPaymentConfig: () => request<PaymentConfig>("/payments/config"),
  updatePaymentConfig: (payload: PaymentConfig) =>
    request<PaymentConfig>("/payments/config", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  adminUpdatePaymentStatus: (
    deliveryId: string,
    payment_status: string,
    utr_number?: string
  ) =>
    request<Delivery>(`/deliveries/${deliveryId}/payment-status`, {
      method: "POST",
      body: JSON.stringify({ payment_status, utr_number }),
    }),
  markDeliveryPaid: (
    deliveryId: string,
    payment_method: "payer_submitted" | "paid_upi" | "paid_cash",
    utr_number?: string
  ) =>
    request<Delivery>(`/deliveries/${deliveryId}/mark-paid`, {
      method: "POST",
      body: JSON.stringify({ payment_method, utr_number }),
    }),
  updateDeliveryLocation: (
    deliveryId: string,
    lat: number,
    lng: number,
    vehicle?: string
  ) =>
    request<Delivery>(`/deliveries/${deliveryId}/location`, {
      method: "POST",
      body: JSON.stringify({ lat, lng, vehicle }),
    }),
};
