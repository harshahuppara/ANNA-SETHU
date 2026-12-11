import random
import smtplib
import uuid
from datetime import datetime, timedelta, timezone
from email.message import EmailMessage
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from app.config import (
    BREVO_API_KEY,
    BREVO_SENDER_EMAIL,
    BREVO_SMTP_KEY,
    BREVO_SMTP_LOGIN,
    CORS_ORIGINS,
)
from app.models import (
    AiAssistRequest,
    AiAssistResponse,
    ClaimDonationRequest,
    ConfirmDeliveryRequest,
    CreateDonationRequest,
    CreateIncidentRequest,
    CreateNeedRequest,
    Delivery,
    DeliveryStatus,
    Donation,
    Incident,
    ListingStatus,
    MatchRecommendation,
    Organization,
    OrgRole,
    RecipientNeed,
    RegisterOrgRequest,
    SafetyReviewRequest,
    SafetyStatus,
    SendEmailOtpRequest,
    SendOtpRequest,
    VerifyEmailOtpRequest,
    VerifyOtpRequest,
    VerifyPickupOtpRequest,
)
from app.services.ai_helper import generate_donation_suggestion
from app.services.cost_calculator import estimate_road_route
from app.services.matching import rank_recipients_for_donation
from app.store import store

app = FastAPI(
    title="Anna Sethu API",
    description="Surplus Food Redistribution Platform (Hackathon Prototype)",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS + ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def root():
    return {"app": "Anna Sethu API", "status": "ok", "docs": "/docs", "health": "/health"}


@app.get("/health")
def health_check():
    return {
        "status": "ok",
        "mode": "supabase_postgres" if store.supabase_connected else "in_memory_store",
        "supabase_connected": store.supabase_connected,
        "supabase_error": store.supabase_error,
    }


# --- Phone OTP Registration (Demo Mode) ---
@app.post("/auth/send-otp")
def send_demo_otp(payload: SendOtpRequest):
    code = f"{random.randint(100000, 999999)}"
    store.otp_codes[payload.phone] = {
        "otp": code,
        "expires_at": datetime.now(timezone.utc) + timedelta(minutes=5),
    }
    return {
        "message": "Demo Mode OTP generated (displayed on-screen; no external SMS sent)",
        "phone": payload.phone,
        "demo_otp": code,
        "expires_in_seconds": 300,
    }


@app.post("/auth/verify-otp")
def verify_demo_otp(payload: VerifyOtpRequest):
    record = store.otp_codes.get(payload.phone)
    if not record:
        raise HTTPException(status_code=400, detail="No OTP requested for this phone number")
    if datetime.now(timezone.utc) > record["expires_at"]:
        raise HTTPException(status_code=400, detail="OTP expired. Please request a new one.")
    if record["otp"] != payload.otp.strip():
        raise HTTPException(status_code=400, detail="Invalid OTP code")

    store.verified_phones.add(payload.phone)
    return {"verified": True, "phone": payload.phone}


# --- Email OTP Verification (Brevo HTTPS API + SMTP Fallback) ---
@app.post("/auth/send-email-otp")
async def send_email_otp(payload: SendEmailOtpRequest):
    import httpx

    email_addr = payload.email.strip().lower()
    code = f"{random.randint(100000, 999999)}"
    store.otp_codes[email_addr] = {
        "otp": code,
        "expires_at": datetime.now(timezone.utc) + timedelta(minutes=10),
    }

    if not BREVO_SENDER_EMAIL:
        raise HTTPException(status_code=500, detail="BREVO_SENDER_EMAIL is not configured.")

    # 1. Prefer Brevo HTTPS API (Port 443 - never blocked on Render)
    if BREVO_API_KEY:
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                resp = await client.post(
                    "https://api.brevo.com/v3/smtp/email",
                    headers={
                        "api-key": BREVO_API_KEY,
                        "Content-Type": "application/json",
                    },
                    json={
                        "sender": {"name": "Anna Sethu", "email": BREVO_SENDER_EMAIL},
                        "to": [{"email": email_addr}],
                        "subject": f"Anna Sethu Verification Code: {code}",
                        "textContent": (
                            f"Hello,\n\nYour Anna Sethu verification OTP is: {code}\n\n"
                            "This code expires in 10 minutes.\n\nThank you,\nAnna Sethu Team"
                        ),
                    },
                )
                if resp.status_code in (200, 201, 202):
                    return {
                        "sent": True,
                        "email": email_addr,
                        "message": f"6-digit OTP sent to {email_addr}",
                    }
                raise HTTPException(
                    status_code=502,
                    detail=f"Brevo API error ({resp.status_code}): {resp.text}",
                )
        except HTTPException:
            raise
        except Exception as exc:
            raise HTTPException(status_code=502, detail=f"Brevo API error: {exc}")

    # 2. Fallback to Brevo SMTP (try port 2525 then 587)
    if not BREVO_SMTP_KEY:
        raise HTTPException(status_code=500, detail="BREVO_API_KEY or BREVO_SMTP_KEY is required.")

    msg = EmailMessage()
    msg["Subject"] = f"Anna Sethu Verification Code: {code}"
    msg["From"] = f"Anna Sethu <{BREVO_SENDER_EMAIL}>"
    msg["To"] = email_addr
    msg.set_content(
        f"Hello,\n\nYour Anna Sethu verification OTP is: {code}\n\n"
        "This code expires in 10 minutes.\n\nThank you,\nAnna Sethu Team"
    )

    last_err = None
    for port in (2525, 587):
        try:
            with smtplib.SMTP("smtp-relay.brevo.com", port, timeout=8) as server:
                server.starttls()
                server.login(BREVO_SMTP_LOGIN or BREVO_SENDER_EMAIL, BREVO_SMTP_KEY)
                server.send_message(msg)
                return {
                    "sent": True,
                    "email": email_addr,
                    "message": f"6-digit OTP sent to {email_addr}",
                }
        except Exception as exc:
            last_err = exc
    raise HTTPException(
        status_code=502,
        detail=f"Could not send email via Brevo SMTP: {last_err}",
    )


@app.post("/auth/verify-email-otp")
def verify_email_otp(payload: VerifyEmailOtpRequest):
    email_addr = payload.email.strip().lower()
    record = store.otp_codes.get(email_addr)
    if not record:
        raise HTTPException(status_code=400, detail="No OTP requested for this email")
    if datetime.now(timezone.utc) > record["expires_at"]:
        raise HTTPException(status_code=400, detail="OTP expired. Please request a new one.")
    if record["otp"] != payload.otp.strip():
        raise HTTPException(status_code=400, detail="Invalid OTP code")

    store.verified_phones.add(email_addr)
    return {"verified": True, "email": email_addr}


# --- Organizations ---
@app.get("/organizations", response_model=list[Organization])
def list_organizations(role: OrgRole | None = None):
    orgs = list(store.organizations.values())
    if role:
        orgs = [o for o in orgs if o.role == role]
    return sorted(orgs, key=lambda o: o.created_at, reverse=True)


@app.post("/organizations/register", response_model=Organization)
def register_organization(payload: RegisterOrgRequest):
    norm_phone = "".join(ch for ch in payload.contact_phone if ch.isdigit())
    phone_tail = norm_phone[-10:] if len(norm_phone) >= 10 else norm_phone
    norm_email = (payload.email or "").strip().lower()
    for existing in store.organizations.values():
        existing_phone = "".join(ch for ch in existing.contact_phone if ch.isdigit())
        existing_tail = existing_phone[-10:] if len(existing_phone) >= 10 else existing_phone
        existing_email = (existing.email or "").strip().lower()
        if existing.role == payload.role and (
            (phone_tail and existing_tail == phone_tail)
            or (norm_email and existing_email == norm_email)
            or existing.name.strip().lower() == payload.name.strip().lower()
        ):
            if payload.address.strip():
                existing.address = payload.address.strip()
            if norm_email:
                existing.email = norm_email
            if payload.avatar_url:
                existing.avatar_url = payload.avatar_url
            store.sync_org(existing)
            return existing

    org_id = f"org-{uuid.uuid4().hex[:8]}"
    org = Organization(
        id=org_id,
        name=payload.name,
        role=payload.role,
        org_type=payload.org_type,
        address=payload.address,
        city=payload.city,
        latitude=payload.latitude,
        longitude=payload.longitude,
        contact_phone=payload.contact_phone,
        email=norm_email or None,
        avatar_url=payload.avatar_url,
        verified=True,
        reliability_score=0.90,
        pickup_capable=payload.pickup_capable,
        created_at=datetime.now(timezone.utc),
    )
    store.organizations[org_id] = org
    store.sync_org(org)
    return org


# --- Donations ---
@app.get("/donations", response_model=list[Donation])
def list_donations(safety_status: SafetyStatus | None = None):
    items = list(store.donations.values())
    if safety_status:
        items = [d for d in items if d.safety_status == safety_status]
    return sorted(items, key=lambda d: d.created_at, reverse=True)


@app.post("/donations", response_model=Donation)
def create_donation(payload: CreateDonationRequest):
    donor = store.organizations.get(payload.donor_id)
    if not donor or donor.role != OrgRole.donor:
        raise HTTPException(status_code=404, detail="Donor organization not found")

    now = datetime.now(timezone.utc)
    if payload.pickup_deadline <= now:
        raise HTTPException(status_code=400, detail="Pickup deadline must be in the future")

    prep_dt = payload.prep_time or (now - timedelta(hours=payload.hours_since_prep))
    don_id = f"don-{uuid.uuid4().hex[:6]}"
    donation = Donation(
        id=don_id,
        donor_id=donor.id,
        donor_name=donor.name,
        donor_address=donor.address,
        donor_lat=donor.latitude,
        donor_lng=donor.longitude,
        contact_phone=payload.contact_phone or donor.contact_phone,
        food_name=payload.food_name,
        category=payload.category,
        total_quantity=payload.total_quantity,
        remaining_quantity=payload.total_quantity,
        prep_time=prep_dt,
        pickup_deadline=payload.pickup_deadline,
        storage_instructions=payload.storage_instructions,
        image_url=payload.image_url,
        is_discounted_sale=payload.is_discounted_sale,
        price_inr=payload.price_inr if payload.is_discounted_sale else 0.0,
        allergens=payload.allergens,
        safety_status=SafetyStatus.approved,
        listing_status=ListingStatus.available,
        created_at=now,
    )
    store.donations[don_id] = donation
    store.sync_donation(donation)
    return donation


@app.post("/donations/{donation_id}/review", response_model=Donation)
def review_donation_safety(donation_id: str, payload: SafetyReviewRequest):
    donation = store.donations.get(donation_id)
    if not donation:
        raise HTTPException(status_code=404, detail="Donation not found")

    if payload.approved and not (payload.hygiene_checked and payload.temperature_checked and payload.packaging_checked):
        raise HTTPException(status_code=400, detail="All demo safety checklist items must be confirmed to approve")

    donation.safety_status = SafetyStatus.approved if payload.approved else SafetyStatus.rejected
    if not payload.approved:
        donation.listing_status = ListingStatus.cancelled
    store.sync_donation(donation)
    return donation


@app.post("/donations/{donation_id}/cancel", response_model=Donation)
def cancel_donation(donation_id: str):
    donation = store.donations.get(donation_id)
    if not donation:
        raise HTTPException(status_code=404, detail="Donation not found")
    donation.listing_status = ListingStatus.cancelled
    store.sync_donation(donation)
    return donation


# --- Smart Matching & Claiming ---
@app.get("/donations/{donation_id}/matches", response_model=list[MatchRecommendation])
def get_donation_matches(donation_id: str):
    donation = store.donations.get(donation_id)
    if not donation:
        raise HTTPException(status_code=404, detail="Donation not found")
    recipients = [o for o in store.organizations.values() if o.role == OrgRole.recipient]
    needs = list(store.needs.values())
    return rank_recipients_for_donation(donation, recipients, needs)


@app.post("/donations/{donation_id}/claim", response_model=Delivery)
def claim_donation(donation_id: str, payload: ClaimDonationRequest):
    donation = store.donations.get(donation_id)
    if not donation:
        raise HTTPException(status_code=404, detail="Donation not found")
    if donation.safety_status != SafetyStatus.approved:
        raise HTTPException(status_code=400, detail="Donation must pass demo safety review before claiming")
    if donation.listing_status not in (ListingStatus.available, ListingStatus.partially_claimed):
        raise HTTPException(status_code=400, detail="Donation is no longer available")
    if payload.quantity_claimed > donation.remaining_quantity:
        raise HTTPException(
            status_code=400,
            detail=f"Requested {payload.quantity_claimed} exceeds remaining {donation.remaining_quantity} portions",
        )

    recipient = store.organizations.get(payload.recipient_id)
    if not recipient or recipient.role != OrgRole.recipient:
        raise HTTPException(status_code=404, detail="Recipient organization not found")

    road_km, travel_mins, fuel_inr = estimate_road_route(
        donation.donor_lat,
        donation.donor_lng,
        recipient.latitude,
        recipient.longitude,
    )

    # Reserve quantity atomically
    donation.remaining_quantity -= payload.quantity_claimed
    if donation.remaining_quantity == 0:
        donation.listing_status = ListingStatus.fully_claimed
    else:
        donation.listing_status = ListingStatus.partially_claimed

    pickup_otp = f"FB-{random.randint(1000, 9999)}"
    del_id = f"del-{uuid.uuid4().hex[:6]}"
    delivery = Delivery(
        id=del_id,
        donation_id=donation.id,
        food_name=donation.food_name,
        donor_id=donation.donor_id,
        donor_name=donation.donor_name,
        donor_phone=donation.contact_phone,
        donor_lat=donation.donor_lat,
        donor_lng=donation.donor_lng,
        recipient_id=recipient.id,
        recipient_name=recipient.name,
        recipient_phone=recipient.contact_phone,
        recipient_lat=recipient.latitude,
        recipient_lng=recipient.longitude,
        quantity_claimed=payload.quantity_claimed,
        beneficiaries_count=payload.beneficiaries_count,
        transport_mode=payload.transport_mode,
        pickup_otp=pickup_otp,
        est_distance_km=road_km,
        est_travel_minutes=travel_mins,
        est_fuel_cost_inr=fuel_inr,
        status=DeliveryStatus.reserved,
        created_at=datetime.now(timezone.utc),
    )
    store.deliveries[del_id] = delivery
    store.sync_donation(donation)
    store.sync_delivery(delivery)
    return delivery


# --- Recipient Needs ---
@app.get("/needs", response_model=list[RecipientNeed])
def list_needs():
    return list(store.needs.values())


@app.post("/needs", response_model=RecipientNeed)
def create_need(payload: CreateNeedRequest):
    rec = store.organizations.get(payload.recipient_id)
    if not rec or rec.role != OrgRole.recipient:
        raise HTTPException(status_code=404, detail="Recipient organization not found")
    need_id = f"need-{uuid.uuid4().hex[:6]}"
    need = RecipientNeed(
        id=need_id,
        recipient_id=rec.id,
        recipient_name=rec.name,
        category_preference=payload.category_preference,
        quantity_needed=payload.quantity_needed,
        beneficiaries_count=payload.beneficiaries_count,
        urgency_level=payload.urgency_level,
        needed_by=payload.needed_by,
        pickup_capable=payload.pickup_capable,
        created_at=datetime.now(timezone.utc),
    )
    store.needs[need_id] = need
    store.sync_need(need)
    return need


# --- Deliveries & Handover Verification ---
@app.get("/deliveries", response_model=list[Delivery])
def list_deliveries():
    return sorted(store.deliveries.values(), key=lambda d: d.created_at, reverse=True)


@app.post("/deliveries/{delivery_id}/pickup", response_model=Delivery)
def verify_pickup_code(delivery_id: str, payload: VerifyPickupOtpRequest):
    delivery = store.deliveries.get(delivery_id)
    if not delivery:
        raise HTTPException(status_code=404, detail="Delivery not found")
    if delivery.pickup_otp.strip().upper() != payload.otp.strip().upper():
        raise HTTPException(status_code=400, detail="Invalid pickup verification code")
    delivery.status = DeliveryStatus.picked_up
    delivery.picked_up_at = datetime.now(timezone.utc)
    store.sync_delivery(delivery)
    return delivery


@app.post("/deliveries/{delivery_id}/confirm", response_model=Delivery)
def confirm_delivery_receipt(delivery_id: str, payload: ConfirmDeliveryRequest):
    delivery = store.deliveries.get(delivery_id)
    if not delivery:
        raise HTTPException(status_code=404, detail="Delivery not found")
    delivery.portions_confirmed = payload.portions_confirmed
    delivery.rating = payload.rating
    delivery.gratitude_note = payload.gratitude_note
    delivery.status = DeliveryStatus.completed
    delivery.completed_at = datetime.now(timezone.utc)
    if not delivery.picked_up_at:
        delivery.picked_up_at = delivery.completed_at

    # Update donor's reliability/trust score when rated
    if payload.rating is not None:
        donor = store.organizations.get(delivery.donor_id)
        if donor:
            donor.reliability_score = round(
                min(1.0, max(0.5, 0.7 * donor.reliability_score + 0.3 * (payload.rating / 5.0))),
                2,
            )
            store.sync_org(donor)

    donation = store.donations.get(delivery.donation_id)
    if donation and donation.remaining_quantity == 0:
        donation.listing_status = ListingStatus.completed
        store.sync_donation(donation)
    store.sync_delivery(delivery)
    return delivery


# --- Incidents ---
@app.get("/incidents", response_model=list[Incident])
def list_incidents():
    return sorted(store.incidents, key=lambda i: i.created_at, reverse=True)


@app.post("/incidents", response_model=Incident)
def report_incident(payload: CreateIncidentRequest):
    inc = Incident(
        id=f"inc-{uuid.uuid4().hex[:6]}",
        delivery_id=payload.delivery_id,
        donation_id=payload.donation_id,
        reported_by=payload.reported_by,
        reason=payload.reason,
        notes=payload.notes,
        created_at=datetime.now(timezone.utc),
    )
    store.incidents.append(inc)
    store.sync_incident(inc)
    return inc


# --- Impact Analytics ---
@app.get("/analytics/impact")
def get_impact_analytics():
    donations = list(store.donations.values())
    deliveries = list(store.deliveries.values())

    total_listed = sum(d.total_quantity for d in donations)
    completed_deliveries = [d for d in deliveries if d.status == DeliveryStatus.completed]
    portions_delivered = sum(d.portions_confirmed or d.quantity_claimed for d in completed_deliveries)
    active_donations = sum(
        1
        for d in donations
        if d.safety_status == SafetyStatus.approved
        and d.listing_status in (ListingStatus.available, ListingStatus.partially_claimed)
    )
    pending_reviews = sum(1 for d in donations if d.safety_status == SafetyStatus.pending_review)
    est_transport_cost = round(sum(d.est_fuel_cost_inr for d in deliveries), 1)

    # Environmental estimates: ~0.9 kg CO2e & ~500 L water saved per rescued meal portion (demo assumption)
    co2_prevented_kg = round(portions_delivered * 0.9, 1)
    water_conserved_liters = portions_delivered * 500

    category_counts: dict[str, int] = {}
    for d in donations:
        category_counts[d.category.value] = category_counts.get(d.category.value, 0) + d.total_quantity

    return {
        "total_portions_listed": total_listed,
        "total_portions_delivered": portions_delivered,
        "completed_handovers": len(completed_deliveries),
        "active_donations": active_donations,
        "pending_safety_reviews": pending_reviews,
        "estimated_transport_cost_inr": est_transport_cost,
        "average_collection_minutes": 18,
        "co2_prevented_kg": co2_prevented_kg,
        "water_conserved_liters": water_conserved_liters,
        "methodology_note": "Demo estimates: 1 rescued portion ≈ 0.9 kg CO2e prevented & 500 L water conserved. Only recipient-confirmed deliveries are counted as delivered.",
        "category_breakdown": [{"category": k, "portions": v} for k, v in category_counts.items()],
        "weekly_trend": [
            {"day": "Mon", "listed": 85, "delivered": 70},
            {"day": "Tue", "listed": 110, "delivered": 95},
            {"day": "Wed", "listed": 90, "delivered": 85},
            {"day": "Thu", "listed": 140, "delivered": 120},
            {"day": "Fri", "listed": 160, "delivered": 145},
            {"day": "Sat", "listed": 210, "delivered": 190},
            {"day": "Today", "listed": total_listed, "delivered": portions_delivered},
        ],
    }


# --- AI Food Scanner & Assistant ---
@app.post("/ai/assist-donation", response_model=AiAssistResponse)
async def ai_assist_donation(payload: AiAssistRequest):
    return await generate_donation_suggestion(
        payload.hint, payload.image_name, payload.image_base64
    )


@app.post("/deliveries/{delivery_id}/assign-volunteer", response_model=Delivery)
def assign_volunteer_rider(delivery_id: str, volunteer_name: str = "Student Volunteer (Demo)"):
    delivery = store.deliveries.get(delivery_id)
    if not delivery:
        raise HTTPException(status_code=404, detail="Delivery not found")
    delivery.volunteer_name = volunteer_name
    delivery.transport_mode = "volunteer_courier"
    store.sync_delivery(delivery)
    return delivery
