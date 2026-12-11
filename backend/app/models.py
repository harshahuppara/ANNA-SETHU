from datetime import datetime
from enum import Enum
from typing import Optional
from pydantic import BaseModel, Field


class OrgRole(str, Enum):
    donor = "donor"
    recipient = "recipient"


class OrgType(str, Enum):
    hotel = "hotel"
    restaurant = "restaurant"
    bakery = "bakery"
    canteen = "canteen"
    wedding_hall = "wedding_hall"
    orphanage = "orphanage"
    ngo = "ngo"
    shelter = "shelter"
    community_kitchen = "community_kitchen"


class FoodCategory(str, Enum):
    cooked_veg = "cooked_veg"
    cooked_nonveg = "cooked_nonveg"
    bakery = "bakery"
    packaged = "packaged"
    raw = "raw"


class SafetyStatus(str, Enum):
    pending_review = "pending_review"
    approved = "approved"
    rejected = "rejected"


class ListingStatus(str, Enum):
    available = "available"
    partially_claimed = "partially_claimed"
    fully_claimed = "fully_claimed"
    completed = "completed"
    cancelled = "cancelled"
    expired = "expired"


class TransportMode(str, Enum):
    recipient_pickup = "recipient_pickup"
    donor_drop = "donor_drop"
    volunteer_courier = "volunteer_courier"


class DeliveryStatus(str, Enum):
    reserved = "reserved"
    picked_up = "picked_up"
    completed = "completed"
    cancelled = "cancelled"
    failed = "failed"


class Organization(BaseModel):
    id: str
    name: str
    role: OrgRole
    org_type: OrgType
    address: str
    city: str = "Mysuru"
    latitude: float
    longitude: float
    contact_phone: str
    email: Optional[str] = None
    avatar_url: Optional[str] = None
    verified: bool = True
    reliability_score: float = 0.92
    pickup_capable: bool = True
    created_at: datetime


class SendOtpRequest(BaseModel):
    phone: str = Field(..., min_length=8, max_length=16)


class VerifyOtpRequest(BaseModel):
    phone: str = Field(..., min_length=8, max_length=16)
    otp: str = Field(..., min_length=4, max_length=6)


class SendEmailOtpRequest(BaseModel):
    email: str = Field(..., min_length=5, max_length=120)


class VerifyEmailOtpRequest(BaseModel):
    email: str = Field(..., min_length=5, max_length=120)
    otp: str = Field(..., min_length=4, max_length=6)


class RegisterOrgRequest(BaseModel):
    name: str = Field(..., min_length=2)
    role: OrgRole
    org_type: OrgType
    address: str = Field(..., min_length=3)
    city: str = "Mysuru"
    latitude: float
    longitude: float
    contact_phone: str = Field(..., min_length=8, max_length=16)
    email: Optional[str] = None
    avatar_url: Optional[str] = None
    pickup_capable: bool = True


class Donation(BaseModel):
    id: str
    donor_id: str
    donor_name: str
    donor_address: str
    donor_lat: float
    donor_lng: float
    contact_phone: str
    food_name: str
    category: FoodCategory
    total_quantity: int
    remaining_quantity: int
    prep_time: datetime
    pickup_deadline: datetime
    storage_instructions: str
    image_url: Optional[str] = None
    is_discounted_sale: bool = False
    price_inr: float = 0.0
    allergens: str = "None specified"
    safety_status: SafetyStatus = SafetyStatus.approved
    listing_status: ListingStatus = ListingStatus.available
    created_at: datetime


class CreateDonationRequest(BaseModel):
    donor_id: str
    food_name: str = Field(..., min_length=2)
    category: FoodCategory
    total_quantity: int = Field(..., gt=0, le=5000)
    hours_since_prep: float = Field(1.0, ge=0.0, le=72.0)
    prep_time: Optional[datetime] = None
    pickup_deadline: datetime
    storage_instructions: str = "Keep covered in food-grade containers"
    image_url: Optional[str] = None
    contact_phone: Optional[str] = None
    is_discounted_sale: bool = False
    price_inr: float = Field(0.0, ge=0.0)
    allergens: str = "None specified"


class RecipientNeed(BaseModel):
    id: str
    recipient_id: str
    recipient_name: str
    category_preference: Optional[FoodCategory] = None
    quantity_needed: int
    beneficiaries_count: int
    urgency_level: float = Field(..., ge=0.0, le=1.0)
    needed_by: datetime
    pickup_capable: bool = True
    created_at: datetime


class CreateNeedRequest(BaseModel):
    recipient_id: str
    category_preference: Optional[FoodCategory] = None
    quantity_needed: int = Field(..., gt=0)
    beneficiaries_count: int = Field(..., gt=0)
    urgency_level: float = Field(0.8, ge=0.0, le=1.0)
    needed_by: datetime
    pickup_capable: bool = True


class SafetyReviewRequest(BaseModel):
    approved: bool
    hygiene_checked: bool = True
    temperature_checked: bool = True
    packaging_checked: bool = True
    reviewer_notes: str = "Verified via demo safety checklist"


class MatchBreakdown(BaseModel):
    urgency: float
    distance: float
    quantity_fit: float
    time_fit: float
    reliability: float


class MatchRecommendation(BaseModel):
    donation_id: str
    recipient_id: str
    recipient_name: str
    recipient_address: str
    recipient_lat: float
    recipient_lng: float
    recipient_phone: str
    match_score: float
    breakdown: MatchBreakdown
    explanations: list[str]
    est_road_distance_km: float
    est_travel_minutes: int
    est_fuel_cost_inr: float
    recommended_transport: TransportMode
    pooled_trip_note: Optional[str] = None


class ClaimDonationRequest(BaseModel):
    recipient_id: str
    quantity_claimed: int = Field(..., gt=0)
    beneficiaries_count: int = Field(..., gt=0)
    transport_mode: TransportMode = TransportMode.recipient_pickup


class Delivery(BaseModel):
    id: str
    donation_id: str
    food_name: str
    donor_id: str
    donor_name: str
    donor_phone: str
    donor_lat: float
    donor_lng: float
    recipient_id: str
    recipient_name: str
    recipient_phone: str
    recipient_lat: float
    recipient_lng: float
    quantity_claimed: int
    beneficiaries_count: int
    portions_confirmed: Optional[int] = None
    transport_mode: TransportMode
    volunteer_name: Optional[str] = None
    pickup_otp: str
    est_distance_km: float
    est_travel_minutes: int
    est_fuel_cost_inr: float
    status: DeliveryStatus = DeliveryStatus.reserved
    rating: Optional[int] = None
    gratitude_note: Optional[str] = None
    created_at: datetime
    picked_up_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None


class VerifyPickupOtpRequest(BaseModel):
    otp: str


class ConfirmDeliveryRequest(BaseModel):
    portions_confirmed: int = Field(..., gt=0)
    rating: Optional[int] = Field(None, ge=1, le=5)
    gratitude_note: Optional[str] = None


class Incident(BaseModel):
    id: str
    delivery_id: Optional[str] = None
    donation_id: Optional[str] = None
    reported_by: str
    reason: str
    notes: str
    created_at: datetime


class CreateIncidentRequest(BaseModel):
    delivery_id: Optional[str] = None
    donation_id: Optional[str] = None
    reported_by: str
    reason: str
    notes: str


class AiAssistRequest(BaseModel):
    hint: str = ""
    image_name: Optional[str] = None
    image_base64: Optional[str] = None


class AiAssistResponse(BaseModel):
    suggested_food_name: str
    suggested_category: FoodCategory
    suggested_portions: int
    suggested_storage: str
    suggested_allergens: str = "Contains Dairy"
    source: str
