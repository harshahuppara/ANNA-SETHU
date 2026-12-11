export type OrgRole = "donor" | "recipient";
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
  | "reserved"
  | "picked_up"
  | "completed"
  | "cancelled"
  | "failed";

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
  prep_time: string;
  pickup_deadline: string;
  storage_instructions: string;
  image_url?: string | null;
  is_discounted_sale: boolean;
  price_inr: number;
  allergens?: string;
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
  pickup_otp: string;
  est_distance_km: number;
  est_travel_minutes: number;
  est_fuel_cost_inr: number;
  status: DeliveryStatus;
  rating?: number | null;
  gratitude_note?: string | null;
  created_at: string;
  picked_up_at?: string | null;
  completed_at?: string | null;
}

export interface Incident {
  id: string;
  delivery_id?: string | null;
  donation_id?: string | null;
  reported_by: string;
  reason: string;
  notes: string;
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
