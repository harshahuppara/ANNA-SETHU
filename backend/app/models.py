from datetime import datetime
from enum import Enum
from typing import Optional
from pydantic import BaseModel, Field


class OrgRole(str, Enum):
    donor = "donor"
    recipient = "recipient"
    volunteer = "volunteer"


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
    bike = "bike"
    auto = "auto"
    van = "van"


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
    pending_approval = "pending_approval"
    reserved = "reserved"
    picked_up = "picked_up"
    completed = "completed"
    rejected = "rejected"
    expired = "expired"
    cancelled = "cancelled"
    failed = "failed"


class AccountStatus(str, Enum):
    PENDING_ADMIN_APPROVAL = "PENDING_ADMIN_APPROVAL"
    APPROVED = "APPROVED"
    REJECTED = "REJECTED"
    NEEDS_CORRECTION = "NEEDS_CORRECTION"
    SUSPENDED = "SUSPENDED"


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
    representative_name: Optional[str] = None
    legal_structure: Optional[str] = None
    license_id: Optional[str] = None
    darpan_id: Optional[str] = None
    registration_certificate_url: Optional[str] = None
    username: Optional[str] = None
    password_hash: Optional[str] = None
    account_status: AccountStatus = AccountStatus.APPROVED
    admin_review_notes: Optional[str] = None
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
    representative_name: Optional[str] = None
    legal_structure: Optional[str] = None
    license_id: Optional[str] = None
    darpan_id: Optional[str] = None
    registration_certificate_url: Optional[str] = None
    username: Optional[str] = None
    password: Optional[str] = None
    avatar_url: Optional[str] = None
    pickup_capable: bool = True


class LoginRequest(BaseModel):
    username: str = Field(..., min_length=2)
    password: str = Field(..., min_length=4)
    role: Optional[OrgRole] = None


class ResetPasswordRequest(BaseModel):
    email: str = Field(..., min_length=5, max_length=120)
    otp: str = Field(..., min_length=4, max_length=6)
    new_password: str = Field(..., min_length=6, max_length=120)
    role: Optional[OrgRole] = None


class ReviewRegistrationRequest(BaseModel):
    account_status: AccountStatus
    notes: Optional[str] = None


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
    quantity_unit: str = "portions"
    prep_time: datetime
    pickup_deadline: datetime
    storage_instructions: str
    image_url: Optional[str] = None
    is_discounted_sale: bool = False
    price_inr: float = 0.0
    allergens: str = "None specified"
    container_policy: str = "bring_own"
    need_volunteer: bool = False
    rider_payer: str = "donor"
    safety_status: SafetyStatus = SafetyStatus.approved
    listing_status: ListingStatus = ListingStatus.available
    created_at: datetime


class CreateDonationRequest(BaseModel):
    donor_id: str
    food_name: str = Field(..., min_length=2)
    category: FoodCategory
    total_quantity: int = Field(..., gt=0, le=5000)
    quantity_unit: str = "portions"
    hours_since_prep: float = Field(1.0, ge=0.0, le=72.0)
    prep_time: Optional[datetime] = None
    pickup_deadline: datetime
    storage_instructions: str = "Keep covered in food-grade containers"
    image_url: Optional[str] = None
    contact_phone: Optional[str] = None
    is_discounted_sale: bool = False
    price_inr: float = Field(0.0, ge=0.0)
    allergens: str = "None specified"
    container_policy: str = "bring_own"
    need_volunteer: bool = False
    rider_payer: str = "donor"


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
    need_volunteer: bool = False
    rider_payer: Optional[str] = None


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
    volunteer_lat: Optional[float] = None
    volunteer_lng: Optional[float] = None
    volunteer_vehicle: Optional[str] = None
    volunteer_upi_id: Optional[str] = None
    rider_fee_inr: float = 0.0
    payment_rate_per_km: float = 10.0
    distance_mode: str = "one_way"
    rider_payer: str = "recipient"
    payment_status: str = "Pending"
    utr_number: Optional[str] = None
    payment_eligible_at: Optional[datetime] = None
    paid_at: Optional[datetime] = None
    pickup_otp: str
    dropoff_otp: str = "DR-0000"
    est_distance_km: float
    est_travel_minutes: int
    est_fuel_cost_inr: float
    status: DeliveryStatus = DeliveryStatus.reserved
    rating: Optional[int] = None
    gratitude_note: Optional[str] = None
    served_photo_url: Optional[str] = None
    created_at: datetime
    decided_at: Optional[datetime] = None
    rejection_reason: Optional[str] = None
    picked_up_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None


class RejectDeliveryRequest(BaseModel):
    reason: str = "Declined by donor"


class VerifyPickupOtpRequest(BaseModel):
    otp: str


class UpdateLocationRequest(BaseModel):
    lat: float
    lng: float
    vehicle: Optional[str] = None


class MarkPaidRequest(BaseModel):
    payment_method: str = "paid_upi"
    utr_number: Optional[str] = None


class PaymentConfig(BaseModel):
    rate_per_km_inr: float = Field(10.0, ge=0.0, le=500.0)
    base_fee_inr: float = Field(20.0, ge=0.0, le=1000.0)
    distance_mode: str = "one_way"  # "one_way" or "round_trip"
    funding_source: str = "recipient"  # "recipient", "ngo", or "platform_csr"


class UpdatePaymentStatusRequest(BaseModel):
    payment_status: str  # Pending, Eligible, Processing, Paid, Failed
    utr_number: Optional[str] = None


class AdminLoginRequest(BaseModel):
    passcode: str


class ConfirmDeliveryRequest(BaseModel):
    portions_confirmed: int = Field(..., gt=0)
    rating: Optional[int] = Field(None, ge=1, le=5)
    gratitude_note: Optional[str] = None
    served_photo_url: Optional[str] = None
    dropoff_otp: Optional[str] = None


class Incident(BaseModel):
    id: str
    delivery_id: Optional[str] = None
    donation_id: Optional[str] = None
    donor_id: Optional[str] = None
    donor_name: Optional[str] = None
    recipient_id: Optional[str] = None
    recipient_name: Optional[str] = None
    reported_by: str
    reporter_role: str = "admin"
    issue_category: str = "Other"
    reason: str
    notes: str
    evidence_photos: list[str] = Field(default_factory=list)
    location_address: Optional[str] = None
    complaint_status: str = "Pending"
    resolved: bool = False
    resolution_notes: Optional[str] = None
    resolved_at: Optional[datetime] = None
    created_at: datetime


class UpdateIncidentStatusRequest(BaseModel):
    complaint_status: str  # Pending, Under Review, Resolved, Rejected
    resolution_notes: Optional[str] = None


class ResolveIncidentRequest(BaseModel):
    resolution_notes: str = "Resolved by Food Safety Admin"


class CreateIncidentRequest(BaseModel):
    delivery_id: Optional[str] = None
    donation_id: Optional[str] = None
    recipient_id: Optional[str] = None
    reported_by: str
    reporter_role: str = "admin"
    issue_category: str = "Other"
    reason: str
    notes: str
    evidence_photos: list[str] = Field(default_factory=list)
    location_address: Optional[str] = None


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
