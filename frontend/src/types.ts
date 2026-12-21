export type OrgRole = "donor" | "recipient" | "volunteer";
export type ActiveView = "landing" | "donor" | "recipient" | "admin" | "volunteer" | "impact";
export type Language = "en" | "kn" | "hi";

export type FoodCategory =
  | "cooked_veg"
  | "cooked_nonveg"
  | "bakery"
  | "packaged"
  | "raw";

export type SafetyStatus = "pending_review" | "approved" | "rejected";
export type ListingStatus =
  | "available"
  | "partially_claimed"
  | "fully_claimed"
  | "completed"
  | "cancelled"
  | "expired";

export type TransportMode =
  | "recipient_pickup"
  | "donor_drop"
  | "volunteer_courier";

export type DeliveryStatus =
  | "pending_approval"
  | "reserved"
  | "picked_up"
  | "completed"
  | "rejected"
  | "expired"
  | "cancelled"
  | "failed";

export type AccountStatus =
  | "PENDING_ADMIN_APPROVAL"
  | "APPROVED"
  | "REJECTED"
  | "NEEDS_CORRECTION"
  | "SUSPENDED";

export interface Organization {
  id: string;
  name: string;
  role: OrgRole;
  org_type: string;
  address: string;
  city: string;
  latitude: number;
  longitude: number;
  contact_phone: string;
  email?: string | null;
  representative_name?: string | null;
  legal_structure?: string | null;
  license_id?: string | null;
  darpan_id?: string | null;
  registration_certificate_url?: string | null;
  username?: string | null;
  account_status?: AccountStatus;
  admin_review_notes?: string | null;
  avatar_url?: string | null;
  verified: boolean;
  reliability_score: number;
  pickup_capable: boolean;
  created_at: string;
}

export interface Donation {
  id: string;
  donor_id: string;
  donor_name: string;
  donor_address: string;
  donor_lat: number;
  donor_lng: number;
  contact_phone: string;
  food_name: string;
  category: FoodCategory;
  total_quantity: number;
  remaining_quantity: number;
  quantity_unit?: string;
  prep_time: string;
  pickup_deadline: string;
  storage_instructions: string;
  image_url?: string | null;
  is_discounted_sale: boolean;
  price_inr: number;
  allergens?: string;
  container_policy?: "bring_own" | "return_next_day" | string;
  need_volunteer?: boolean;
  rider_payer?: "donor" | "recipient" | string;
  safety_status: SafetyStatus;
  listing_status: ListingStatus;
  created_at: string;
}

export interface MatchBreakdown {
  urgency: number;
  distance: number;
  quantity_fit: number;
  time_fit: number;
  reliability: number;
}

export interface MatchRecommendation {
  donation_id: string;
  recipient_id: string;
  recipient_name: string;
  recipient_address: string;
  recipient_lat: number;
  recipient_lng: number;
  recipient_phone: string;
  match_score: number;
  breakdown: MatchBreakdown;
  explanations: string[];
  est_road_distance_km: number;
  est_travel_minutes: number;
  est_fuel_cost_inr: number;
  recommended_transport: TransportMode;
  pooled_trip_note?: string | null;
}

export interface Delivery {
  id: string;
  donation_id: string;
  food_name: string;
  donor_id: string;
  donor_name: string;
  donor_phone: string;
  donor_lat: number;
  donor_lng: number;
  recipient_id: string;
  recipient_name: string;
  recipient_phone: string;
  recipient_lat: number;
  recipient_lng: number;
  quantity_claimed: number;
  beneficiaries_count: number;
  portions_confirmed?: number | null;
  transport_mode: TransportMode;
  volunteer_name?: string | null;
  volunteer_lat?: number | null;
  volunteer_lng?: number | null;
  volunteer_vehicle?: string | null;
  volunteer_upi_id?: string | null;
  rider_fee_inr?: number;
  payment_rate_per_km?: number;
  distance_mode?: "one_way" | "round_trip" | string;
  rider_payer?: "donor" | "recipient" | "ngo" | "platform_csr" | string;
  payment_status?:
    | "Pending"
    | "Eligible"
    | "Processing"
    | "Paid"
    | "Failed"
    | "unpaid"
    | "payer_submitted"
    | "paid_upi"
    | "paid_cash"
    | "not_applicable"
    | string;
  utr_number?: string | null;
  payment_eligible_at?: string | null;
  paid_at?: string | null;
  pickup_otp: string;
  dropoff_otp?: string;
  est_distance_km: number;
  est_travel_minutes: number;
  est_fuel_cost_inr: number;
  status: DeliveryStatus;
  rating?: number | null;
  gratitude_note?: string | null;
  served_photo_url?: string | null;
  created_at: string;
  decided_at?: string | null;
  rejection_reason?: string | null;
  picked_up_at?: string | null;
  completed_at?: string | null;
}

export interface RecipientNeed {
  id: string;
  recipient_id: string;
  recipient_name: string;
  category_preference?: FoodCategory | null;
  quantity_needed: number;
  beneficiaries_count: number;
  urgency_level: number;
  needed_by: string;
  pickup_capable: boolean;
  created_at: string;
}

export interface PaymentConfig {
  rate_per_km_inr: number;
  base_fee_inr: number;
  distance_mode: "one_way" | "round_trip" | string;
  funding_source: string;
}

export interface Incident {
  id: string;
  delivery_id?: string | null;
  donation_id?: string | null;
  donor_id?: string | null;
  donor_name?: string | null;
  recipient_id?: string | null;
  recipient_name?: string | null;
  reported_by: string;
  reporter_role?: string;
  issue_category?: string;
  reason: string;
  notes: string;
  evidence_photos?: string[];
  location_address?: string | null;
  complaint_status?: "Pending" | "Under Review" | "Resolved" | "Rejected" | string;
  resolved?: boolean;
  resolution_notes?: string | null;
  resolved_at?: string | null;
  created_at: string;
}

export interface ImpactAnalytics {
  total_portions_listed: number;
  total_portions_delivered: number;
  completed_handovers: number;
  active_donations: number;
  pending_safety_reviews: number;
  estimated_transport_cost_inr: number;
  average_collection_minutes: number;
  co2_prevented_kg: number;
  water_conserved_liters: number;
  methodology_note: string;
  category_breakdown: { category: string; portions: number }[];
  weekly_trend: { day: string; listed: number; delivered: number }[];
}
