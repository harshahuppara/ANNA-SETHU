import asyncio
import hashlib
import hmac
import random
import secrets
import smtplib
import uuid
from datetime import datetime, timedelta, timezone
from email.message import EmailMessage
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from app.config import (
    ADMIN_PASSCODE,
    BREVO_API_KEY,
    BREVO_SENDER_EMAIL,
    BREVO_SMTP_KEY,
    BREVO_SMTP_LOGIN,
    CORS_ORIGINS,
)
from app.models import (
    AccountStatus,
    AdminLoginRequest,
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
    LoginRequest,
    MarkPaidRequest,
    MatchRecommendation,
    Organization,
    OrgRole,
    PaymentConfig,
    RecipientNeed,
    RegisterOrgRequest,
    RejectDeliveryRequest,
    ResetPasswordRequest,
    ResolveIncidentRequest,
    ReviewRegistrationRequest,
    SafetyReviewRequest,
    SafetyStatus,
    SendEmailOtpRequest,
    SendOtpRequest,
    TransportMode,
    UpdateIncidentStatusRequest,
    UpdateLocationRequest,
    UpdatePaymentStatusRequest,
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


ANNA_SETHU_LOGO_URL = "https://raw.githubusercontent.com/harshahuppara/ANNA-SETHU/main/frontend/public/images/anna-sethu-logo.jpg"


async def _send_brand_email(
    to_email: str,
    subject: str,
    heading: str,
    body_html: str,
    text_body: str,
) -> bool:
    """Send a branded ANNA SETHU notification email via Brevo API (or SMTP fallback)."""
    import httpx

    target = (to_email or "").strip().lower()
    if not target or not BREVO_SENDER_EMAIL:
        return False

    html_content = f"""
    <div style="font-family:Arial,sans-serif;background:#f8fafc;padding:24px;">
      <div style="max-width:540px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;box-shadow:0 4px 12px rgba(15,23,42,0.06);">
        <div style="background:#059669;padding:20px;text-align:center;color:#ffffff;">
          <img src="{ANNA_SETHU_LOGO_URL}" alt="ANNA SETHU" width="72" height="72" style="border-radius:50%;border:3px solid #ffffff;display:block;margin:0 auto 10px auto;" />
          <h2 style="margin:0;font-size:20px;letter-spacing:0.6px;">ANNA SETHU</h2>
          <p style="margin:4px 0 0 0;font-size:12px;color:#d1fae5;">Connecting Food, Nourishing Lives</p>
        </div>
        <div style="padding:24px;color:#0f172a;font-size:14px;line-height:1.6;">
          <h3 style="margin:0 0 12px 0;font-size:16px;color:#047857;">{heading}</h3>
          {body_html}
          <hr style="border:none;border-top:1px solid #e2e8f0;margin:20px 0 14px 0;" />
          <p style="margin:0;font-size:12px;color:#475569;">
            Warm regards,<br />
            <strong>Team ANNA SETHU</strong>
          </p>
        </div>
      </div>
    </div>
    """

    if BREVO_API_KEY:
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                resp = await client.post(
                    "https://api.brevo.com/v3/smtp/email",
                    headers={"api-key": BREVO_API_KEY, "Content-Type": "application/json"},
                    json={
                        "sender": {"name": "Team ANNA SETHU", "email": BREVO_SENDER_EMAIL},
                        "to": [{"email": target}],
                        "subject": subject,
                        "htmlContent": html_content,
                        "textContent": f"{text_body}\n\nWarm regards,\nTeam ANNA SETHU",
                    },
                )
                return resp.status_code in (200, 201, 202)
        except Exception:
            return False

    if BREVO_SMTP_KEY:
        msg = EmailMessage()
        msg["Subject"] = subject
        msg["From"] = f"Team ANNA SETHU <{BREVO_SENDER_EMAIL}>"
        msg["To"] = target
        msg.set_content(f"{text_body}\n\nWarm regards,\nTeam ANNA SETHU")
        for port in (2525, 587):
            try:
                with smtplib.SMTP("smtp-relay.brevo.com", port, timeout=8) as server:
                    server.starttls()
                    server.login(BREVO_SMTP_LOGIN or BREVO_SENDER_EMAIL, BREVO_SMTP_KEY)
                    server.send_message(msg)
                    return True
            except Exception:
                continue
    return False


async def _send_payment_emails(delivery: Delivery, payer_label: str, method_label: str) -> None:
    """Email both the volunteer (amount received) and the payer (amount deducted)."""
    amount_str = f"₹{delivery.rider_fee_inr:.2f}"
    vol_name = (delivery.volunteer_name or "Assigned Volunteer").strip()

    # 1. Find volunteer email from registered volunteer organizations
    vol_email = None
    for org in store.organizations.values():
        if org.role == OrgRole.volunteer and org.email:
            if org.name.strip().lower() == vol_name.lower() or vol_name.lower() in org.name.strip().lower():
                vol_email = org.email
                break

    if vol_email:
        await _send_brand_email(
            to_email=vol_email,
            subject=f"Payment Received: {amount_str} from {payer_label} | ANNA SETHU",
            heading="Volunteer Payout Credited",
            body_html=(
                f"<p>Dear <strong>{vol_name}</strong>,</p>"
                f"<p>You have received a payout of <strong>{amount_str}</strong> from "
                f"<strong>{payer_label}</strong> via <strong>{method_label}</strong>.</p>"
                f"<p style='background:#ecfdf5;border:1px solid #a7f3d0;border-radius:10px;padding:12px;font-size:13px;'>"
                f"<strong>Food Item:</strong> {delivery.food_name}<br/>"
                f"<strong>Delivery ID:</strong> {delivery.id}<br/>"
                f"<strong>Verified Distance:</strong> {delivery.est_distance_km} km"
                + (f"<br/><strong>Ref / UTR:</strong> {delivery.utr_number}" if delivery.utr_number else "")
                + "</p>"
                "<p>Thank you for helping deliver surplus food safely with ANNA SETHU.</p>"
            ),
            text_body=(
                f"Dear {vol_name},\n\n"
                f"You have received {amount_str} from {payer_label} via {method_label} "
                f"for delivering '{delivery.food_name}' (Delivery ID: {delivery.id})."
            ),
        )

    # 2. Find sender/payer email and notify them of the amount deducted
    payer_email = None
    if delivery.rider_payer == "recipient":
        rec_org = store.organizations.get(delivery.recipient_id)
        if rec_org and rec_org.email:
            payer_email = rec_org.email
    elif delivery.rider_payer == "donor":
        donor_org = store.organizations.get(delivery.donor_id)
        if donor_org and donor_org.email:
            payer_email = donor_org.email
    else:
        payer_email = BREVO_SENDER_EMAIL

    if payer_email:
        await _send_brand_email(
            to_email=payer_email,
            subject=f"Payment Deducted: {amount_str} Sent to {vol_name} | ANNA SETHU",
            heading="Payment Deduction Confirmation",
            body_html=(
                f"<p>Dear <strong>{payer_label}</strong>,</p>"
                f"<p>An amount of <strong>{amount_str}</strong> has been deducted/paid via "
                f"<strong>{method_label}</strong> to Volunteer <strong>{vol_name}</strong>.</p>"
                f"<p style='background:#f8fafc;border:1px solid #cbd5e1;border-radius:10px;padding:12px;font-size:13px;'>"
                f"<strong>Food Item:</strong> {delivery.food_name}<br/>"
                f"<strong>Delivery ID:</strong> {delivery.id}<br/>"
                f"<strong>Verified Distance:</strong> {delivery.est_distance_km} km"
                + (f"<br/><strong>Ref / UTR:</strong> {delivery.utr_number}" if delivery.utr_number else "")
                + "</p>"
            ),
            text_body=(
                f"Dear {payer_label},\n\n"
                f"An amount of {amount_str} has been deducted/paid via {method_label} to "
                f"Volunteer {vol_name} for '{delivery.food_name}' (Delivery ID: {delivery.id})."
            ),
        )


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

    logo_url = "https://raw.githubusercontent.com/harshahuppara/ANNA-SETHU/main/frontend/public/images/anna-sethu-logo.jpg"
    html_body = f"""
    <div style="font-family:Arial,sans-serif;background:#f8fafc;padding:24px;">
      <div style="max-width:480px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;">
        <div style="background:#059669;padding:20px;text-align:center;color:#ffffff;">
          <img src="{logo_url}" alt="Anna Sethu" width="72" height="72" style="border-radius:50%;border:3px solid #ffffff;display:block;margin:0 auto 10px auto;" />
          <h2 style="margin:0;font-size:20px;letter-spacing:0.5px;">ANNA SETHU</h2>
          <p style="margin:4px 0 0 0;font-size:12px;color:#d1fae5;">Connecting Food, Nourishing Lives</p>
        </div>
        <div style="padding:24px;text-align:center;color:#0f172a;">
          <p style="margin:0 0 12px 0;font-size:14px;color:#475569;">Use the 6-digit verification code below to verify your email:</p>
          <div style="display:inline-block;background:#ecfdf5;border:2px dashed #10b981;border-radius:12px;padding:12px 28px;margin:8px 0 16px 0;">
            <span style="font-family:monospace;font-size:28px;font-weight:bold;letter-spacing:6px;color:#047857;">{code}</span>
          </div>
          <p style="margin:0 0 12px 0;font-size:12px;color:#64748b;">This code expires in 10 minutes. If you didn't request this, you can safely ignore this email.</p>
          <p style="margin:0;font-size:12px;color:#475569;">Warm regards,<br/><strong>Team ANNA SETHU</strong></p>
        </div>
      </div>
    </div>
    """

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
                        "htmlContent": html_body,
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


@app.post("/admin/login")
def admin_login(payload: AdminLoginRequest):
    if payload.passcode.strip() != ADMIN_PASSCODE:
        raise HTTPException(status_code=401, detail="Invalid Admin Passcode")
    return {"authenticated": True}


def _hash_password(password: str) -> str:
    salt = secrets.token_hex(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 100_000)
    return f"{salt}${dk.hex()}"


def _verify_password(password: str, stored_hash: str) -> bool:
    try:
        salt, expected_hex = stored_hash.split("$", 1)
        dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 100_000)
        return hmac.compare_digest(dk.hex(), expected_hex)
    except Exception:
        return False


def _public_org(org: Organization) -> Organization:
    return org.model_copy(update={"password_hash": None})


@app.post("/auth/login", response_model=Organization)
def login_organization(payload: LoginRequest):
    uname = payload.username.strip().lower()
    org = next(
        (
            o
            for o in store.organizations.values()
            if (o.username or "").strip().lower() == uname
            and (payload.role is None or o.role == payload.role)
        ),
        None,
    )
    if not org:
        other = next(
            (o for o in store.organizations.values() if (o.username or "").strip().lower() == uname),
            None,
        )
        if other and payload.role:
            raise HTTPException(
                status_code=403,
                detail=f"This account is registered as a {other.role.value}, not {payload.role.value}.",
            )
        raise HTTPException(status_code=401, detail="Invalid username or password")

    if not org.password_hash or not _verify_password(payload.password, org.password_hash):
        raise HTTPException(status_code=401, detail="Invalid username or password")

    if org.account_status == AccountStatus.PENDING_ADMIN_APPROVAL:
        raise HTTPException(
            status_code=403,
            detail="Your registration is pending Admin approval. Please wait for approval before logging in.",
        )
    if org.account_status == AccountStatus.REJECTED:
        note = f" Reason: {org.admin_review_notes}" if org.admin_review_notes else ""
        raise HTTPException(
            status_code=403,
            detail=f"Your registration was rejected by Admin.{note}",
        )
    if org.account_status == AccountStatus.NEEDS_CORRECTION:
        note = f" Admin note: {org.admin_review_notes}" if org.admin_review_notes else ""
        raise HTTPException(
            status_code=403,
            detail=f"Admin requested corrections to your registration.{note}",
        )
    if org.account_status == AccountStatus.SUSPENDED:
        raise HTTPException(
            status_code=403,
            detail="Your account has been suspended by Admin.",
        )
    if org.account_status != AccountStatus.APPROVED:
        raise HTTPException(status_code=403, detail="Account is not active.")

    return _public_org(org)


@app.post("/auth/reset-password")
def reset_password(payload: ResetPasswordRequest):
    email_addr = payload.email.strip().lower()
    record = store.otp_codes.get(f"email:{email_addr}")
    if not record:
        raise HTTPException(status_code=400, detail="Please request a Password Reset OTP first")
    if datetime.now(timezone.utc) > record["expires_at"]:
        raise HTTPException(status_code=400, detail="OTP expired. Please request a new one")
    if record["code"] != payload.otp.strip():
        raise HTTPException(status_code=400, detail="Invalid OTP code")

    org = next(
        (
            o
            for o in store.organizations.values()
            if (o.email or "").strip().lower() == email_addr
            and (payload.role is None or o.role == payload.role)
        ),
        None,
    )
    if not org:
        raise HTTPException(
            status_code=404,
            detail="No registered account found for that email address and role.",
        )

    org.password_hash = _hash_password(payload.new_password)
    store.sync_org(org)
    store.otp_codes.pop(f"email:{email_addr}", None)
    return {
        "reset": True,
        "username": org.username,
        "message": "Password reset successfully! You can now log in with your new password.",
    }


@app.post("/organizations/{org_id}/verify", response_model=Organization)
def verify_organization(org_id: str, verified: bool = True):
    org = store.organizations.get(org_id)
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found")
    org.verified = verified
    org.account_status = AccountStatus.APPROVED if verified else AccountStatus.SUSPENDED
    store.sync_org(org)
    return _public_org(org)


@app.post("/organizations/{org_id}/review-registration", response_model=Organization)
def review_organization_registration(org_id: str, payload: ReviewRegistrationRequest):
    org = store.organizations.get(org_id)
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found")
    org.account_status = payload.account_status
    org.verified = payload.account_status == AccountStatus.APPROVED
    if payload.notes is not None:
        org.admin_review_notes = payload.notes.strip() or None
    store.sync_org(org)
    return _public_org(org)


# --- Organizations ---
@app.get("/organizations", response_model=list[Organization])
def list_organizations(role: OrgRole | None = None):
    orgs = [_public_org(o) for o in store.organizations.values()]
    if role:
        orgs = [o for o in orgs if o.role == role]
    return sorted(orgs, key=lambda o: o.created_at, reverse=True)


@app.post("/organizations/register", response_model=Organization)
def register_organization(payload: RegisterOrgRequest):
    norm_phone = "".join(ch for ch in payload.contact_phone if ch.isdigit())
    phone_tail = norm_phone[-10:] if len(norm_phone) >= 10 else norm_phone
    norm_email = (payload.email or "").strip().lower()
    norm_username = (payload.username or "").strip().lower()

    if norm_username:
        taken = any(
            o.role == payload.role
            and (o.username or "").strip().lower() == norm_username
            and (o.email or "").strip().lower() != norm_email
            for o in store.organizations.values()
        )
        if taken:
            raise HTTPException(
                status_code=400,
                detail=f"Username is already taken for {payload.role.value}. Please choose another.",
            )

    pwd_hash = _hash_password(payload.password) if payload.password else None

    for existing in store.organizations.values():
        existing_phone = "".join(ch for ch in existing.contact_phone if ch.isdigit())
        existing_tail = existing_phone[-10:] if len(existing_phone) >= 10 else existing_phone
        existing_email = (existing.email or "").strip().lower()
        if existing.role == payload.role and (
            (norm_email and existing_email == norm_email)
            or (not norm_username and phone_tail and existing_tail == phone_tail)
            or (not norm_username and existing.name.strip().lower() == payload.name.strip().lower())
        ):
            if payload.address.strip():
                existing.address = payload.address.strip()
            if norm_email:
                existing.email = norm_email
            if payload.representative_name:
                existing.representative_name = payload.representative_name.strip()
            if payload.legal_structure:
                existing.legal_structure = payload.legal_structure.strip()
            if payload.license_id:
                existing.license_id = payload.license_id.strip()
            if payload.darpan_id:
                existing.darpan_id = payload.darpan_id.strip()
            if payload.registration_certificate_url and payload.role == OrgRole.recipient:
                existing.registration_certificate_url = payload.registration_certificate_url
            if norm_username:
                existing.username = norm_username
            if pwd_hash:
                existing.password_hash = pwd_hash
                existing.account_status = AccountStatus.PENDING_ADMIN_APPROVAL
                existing.verified = False
            if payload.avatar_url:
                existing.avatar_url = payload.avatar_url
            store.sync_org(existing)
            return _public_org(existing)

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
        representative_name=payload.representative_name.strip() if payload.representative_name else None,
        legal_structure=payload.legal_structure.strip() if payload.legal_structure else None,
        license_id=payload.license_id.strip() if payload.license_id else None,
        darpan_id=payload.darpan_id.strip() if payload.darpan_id else None,
        registration_certificate_url=(
            payload.registration_certificate_url if payload.role == OrgRole.recipient else None
        ),
        username=norm_username or None,
        password_hash=pwd_hash,
        account_status=AccountStatus.PENDING_ADMIN_APPROVAL,
        avatar_url=payload.avatar_url,
        verified=False,
        reliability_score=0.90,
        pickup_capable=payload.pickup_capable,
        created_at=datetime.now(timezone.utc),
    )
    store.organizations[org_id] = org
    store.sync_org(org)
    return _public_org(org)


def _expire_past_deadlines() -> None:
    """Automatically mark past-deadline donations and their pending requests as expired."""
    with store.lock:
        now = datetime.now(timezone.utc)
        expired_ids: set[str] = set()
        for don in store.donations.values():
            if (
                don.listing_status in (ListingStatus.available, ListingStatus.partially_claimed)
                and don.pickup_deadline <= now
            ):
                don.listing_status = ListingStatus.expired
                store.sync_donation(don)
            if don.listing_status == ListingStatus.expired:
                expired_ids.add(don.id)

        if expired_ids:
            for deliv in store.deliveries.values():
                if (
                    deliv.donation_id in expired_ids
                    and deliv.status == DeliveryStatus.pending_approval
                ):
                    deliv.status = DeliveryStatus.expired
                    deliv.decided_at = now
                    deliv.rejection_reason = "Food post expired before donor approval"
                    store.sync_delivery(deliv)


async def _expiry_background_worker() -> None:
    while True:
        try:
            _expire_past_deadlines()
        except Exception:
            pass
        await asyncio.sleep(30)


@app.on_event("startup")
async def start_expiry_worker() -> None:
    asyncio.create_task(_expiry_background_worker())


# --- Donations ---
@app.get("/donations", response_model=list[Donation])
def list_donations(safety_status: SafetyStatus | None = None):
    _expire_past_deadlines()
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
        quantity_unit=payload.quantity_unit,
        prep_time=prep_dt,
        pickup_deadline=payload.pickup_deadline,
        storage_instructions=payload.storage_instructions,
        image_url=payload.image_url,
        is_discounted_sale=payload.is_discounted_sale,
        price_inr=payload.price_inr if payload.is_discounted_sale else 0.0,
        allergens=payload.allergens,
        container_policy=payload.container_policy,
        need_volunteer=payload.need_volunteer,
        rider_payer=payload.rider_payer,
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
async def claim_donation(donation_id: str, payload: ClaimDonationRequest):
    _expire_past_deadlines()
    donation = store.donations.get(donation_id)
    if not donation:
        raise HTTPException(status_code=404, detail="Donation not found")
    if donation.safety_status != SafetyStatus.approved:
        raise HTTPException(status_code=400, detail="Donation must pass demo safety review before claiming")
    if donation.listing_status not in (ListingStatus.available, ListingStatus.partially_claimed):
        raise HTTPException(status_code=400, detail="Donation is no longer available")
    if donation.pickup_deadline <= datetime.now(timezone.utc):
        raise HTTPException(status_code=400, detail="This food post has expired")
    if payload.quantity_claimed > donation.remaining_quantity:
        raise HTTPException(
            status_code=400,
            detail=f"Requested {payload.quantity_claimed} exceeds remaining {donation.remaining_quantity} {donation.quantity_unit}",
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

    # Quantity is NOT deducted until the donor explicitly approves this request.
    needs_rider = (
        donation.need_volunteer
        or payload.need_volunteer
        or payload.transport_mode == TransportMode.volunteer_courier
    )
    effective_transport = (
        TransportMode.volunteer_courier if needs_rider else payload.transport_mode
    )
    cfg = store.payment_config
    multiplier = 2.0 if cfg.distance_mode == "round_trip" else 1.0
    rider_fee = (
        round(cfg.base_fee_inr + (road_km * multiplier) * cfg.rate_per_km_inr, 2)
        if needs_rider
        else 0.0
    )
    payer = cfg.funding_source or "recipient"
    pay_status = "Pending" if needs_rider else "not_applicable"

    pickup_otp = f"FB-{random.randint(1000, 9999)}"
    dropoff_otp = f"DR-{random.randint(1000, 9999)}"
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
        transport_mode=effective_transport,
        rider_fee_inr=rider_fee,
        payment_rate_per_km=cfg.rate_per_km_inr if needs_rider else 0.0,
        distance_mode=cfg.distance_mode,
        rider_payer=payer,
        payment_status=pay_status,
        pickup_otp=pickup_otp,
        dropoff_otp=dropoff_otp,
        est_distance_km=road_km,
        est_travel_minutes=travel_mins,
        est_fuel_cost_inr=fuel_inr,
        status=DeliveryStatus.pending_approval,
        created_at=datetime.now(timezone.utc),
    )
    store.deliveries[del_id] = delivery
    store.sync_delivery(delivery)

    # Notify donor via branded email to confirm the incoming food request
    donor_org = store.organizations.get(donation.donor_id)
    if donor_org and donor_org.email:
        await _send_brand_email(
            to_email=donor_org.email,
            subject=f"Action Required: {recipient.name} Requested '{donation.food_name}' | ANNA SETHU",
            heading="New Food Claim Request — Please Confirm",
            body_html=(
                f"<p>Dear <strong>{donation.donor_name}</strong>,</p>"
                f"<p><strong>{recipient.name}</strong> ({recipient.city}) needs your surplus food and has "
                f"submitted a request for <strong>{payload.quantity_claimed} {donation.quantity_unit}</strong> "
                f"of <strong>{donation.food_name}</strong> (serving approx. {payload.beneficiaries_count} people).</p>"
                "<p style='background:#fefce8;border:1px solid #fde047;border-radius:10px;padding:12px;font-size:13px;color:#854d0e;'>"
                "<strong>Please confirm:</strong> Open your <strong>ANNA SETHU Donor Dashboard</strong> to "
                "<strong>Accept</strong> or <strong>Reject</strong> this request so pickup can proceed."
                "</p>"
            ),
            text_body=(
                f"Dear {donation.donor_name},\n\n"
                f"{recipient.name} ({recipient.city}) requested {payload.quantity_claimed} {donation.quantity_unit} "
                f"of '{donation.food_name}'. Please log in to your ANNA SETHU Donor Dashboard to confirm (Accept or Reject)."
            ),
        )

    return delivery


@app.post("/deliveries/{delivery_id}/approve", response_model=Delivery)
def approve_delivery_request(delivery_id: str):
    _expire_past_deadlines()
    with store.lock:
        delivery = store.deliveries.get(delivery_id)
        if not delivery:
            raise HTTPException(status_code=404, detail="Request not found")
        if delivery.status != DeliveryStatus.pending_approval:
            raise HTTPException(
                status_code=400,
                detail=f"Request cannot be approved (current status: {delivery.status.value})",
            )

        ok, err_msg = store.atomic_deduct_donation_quantity(
            delivery.donation_id, delivery.quantity_claimed
        )
        if not ok:
            raise HTTPException(status_code=400, detail=err_msg)

        delivery.status = DeliveryStatus.reserved
        delivery.decided_at = datetime.now(timezone.utc)
        store.sync_delivery(delivery)
        return delivery


@app.post("/deliveries/{delivery_id}/reject", response_model=Delivery)
def reject_delivery_request(delivery_id: str, payload: RejectDeliveryRequest):
    with store.lock:
        delivery = store.deliveries.get(delivery_id)
        if not delivery:
            raise HTTPException(status_code=404, detail="Request not found")
        if delivery.status != DeliveryStatus.pending_approval:
            raise HTTPException(
                status_code=400,
                detail=f"Request cannot be rejected (current status: {delivery.status.value})",
            )
        delivery.status = DeliveryStatus.rejected
        delivery.decided_at = datetime.now(timezone.utc)
        delivery.rejection_reason = payload.reason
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
    if payload.dropoff_otp is not None and delivery.dropoff_otp != "DR-0000":
        if delivery.dropoff_otp.strip().upper() != payload.dropoff_otp.strip().upper():
            raise HTTPException(status_code=400, detail="Invalid drop-off handover OTP")
    delivery.portions_confirmed = payload.portions_confirmed
    delivery.rating = payload.rating
    delivery.gratitude_note = payload.gratitude_note
    delivery.served_photo_url = payload.served_photo_url
    delivery.status = DeliveryStatus.completed
    delivery.completed_at = datetime.now(timezone.utc)
    if not delivery.picked_up_at:
        delivery.picked_up_at = delivery.completed_at

    # Mark volunteer payment as Eligible upon verified handover (prevent duplicate generation)
    if delivery.transport_mode == TransportMode.volunteer_courier and delivery.payment_status in (
        "Pending",
        "unpaid",
        "Failed",
    ):
        cfg = store.payment_config
        multiplier = 2.0 if cfg.distance_mode == "round_trip" else 1.0
        delivery.payment_rate_per_km = cfg.rate_per_km_inr
        delivery.distance_mode = cfg.distance_mode
        delivery.rider_fee_inr = round(
            cfg.base_fee_inr + (delivery.est_distance_km * multiplier) * cfg.rate_per_km_inr,
            2,
        )
        delivery.rider_payer = cfg.funding_source or "recipient"
        delivery.payment_status = "Eligible"
        delivery.payment_eligible_at = datetime.now(timezone.utc)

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
    if payload.reporter_role.strip().lower() == "volunteer":
        raise HTTPException(
            status_code=403,
            detail="Volunteers act as collection intermediaries only and cannot submit food issue reports.",
        )

    donor_id = None
    donor_name = None
    recipient_id = payload.recipient_id
    recipient_name = None
    donation_id = payload.donation_id

    if payload.delivery_id:
        delivery = store.deliveries.get(payload.delivery_id)
        if not delivery:
            raise HTTPException(status_code=404, detail="Delivery record not found")
        if payload.reporter_role.strip().lower() == "recipient":
            if not payload.recipient_id or payload.recipient_id != delivery.recipient_id:
                raise HTTPException(
                    status_code=403,
                    detail="Only the accepting NGO for this delivery can report a food issue.",
                )
            if delivery.status not in (DeliveryStatus.picked_up, DeliveryStatus.completed):
                raise HTTPException(
                    status_code=400,
                    detail="Food issue reports can be submitted only after receiving/inspecting the food.",
                )
        donation_id = delivery.donation_id
        donor_id = delivery.donor_id
        donor_name = delivery.donor_name
        recipient_id = delivery.recipient_id
        recipient_name = delivery.recipient_name
    elif donation_id:
        don = store.donations.get(donation_id)
        if don:
            donor_id = don.donor_id
            donor_name = don.donor_name

    inc = Incident(
        id=f"inc-{uuid.uuid4().hex[:6]}",
        delivery_id=payload.delivery_id,
        donation_id=donation_id,
        donor_id=donor_id,
        donor_name=donor_name,
        recipient_id=recipient_id,
        recipient_name=recipient_name,
        reported_by=payload.reported_by,
        reporter_role=payload.reporter_role,
        issue_category=payload.issue_category,
        reason=payload.reason,
        notes=payload.notes,
        evidence_photos=payload.evidence_photos,
        location_address=payload.location_address,
        complaint_status="Pending",
        created_at=datetime.now(timezone.utc),
    )
    store.incidents.append(inc)
    store.sync_incident(inc)
    return inc


@app.post("/incidents/{incident_id}/status", response_model=Incident)
async def update_incident_status(incident_id: str, payload: UpdateIncidentStatusRequest):
    allowed = ("Pending", "Under Review", "Resolved", "Rejected")
    if payload.complaint_status not in allowed:
        raise HTTPException(status_code=400, detail=f"Status must be one of {allowed}")
    for inc in store.incidents:
        if inc.id == incident_id:
            inc.complaint_status = payload.complaint_status
            inc.resolved = payload.complaint_status in ("Resolved", "Rejected")
            if payload.resolution_notes is not None:
                inc.resolution_notes = payload.resolution_notes.strip() or None
            if inc.resolved:
                inc.resolved_at = datetime.now(timezone.utc)
            store.sync_incident(inc)

            # Notify accepting NGO by branded email if available (non-blocking)
            if inc.recipient_id:
                rec_org = store.organizations.get(inc.recipient_id)
                if rec_org and rec_org.email:
                    await _send_brand_email(
                        to_email=rec_org.email,
                        subject=f"Food Issue Report Update: {inc.complaint_status} | ANNA SETHU",
                        heading="Food Issue Report Status Updated",
                        body_html=(
                            f"<p>Dear <strong>{rec_org.name}</strong>,</p>"
                            f"<p>Your food issue report (<strong>{inc.issue_category}</strong>) has been updated to "
                            f"<strong>{inc.complaint_status}</strong>.</p>"
                            f"<p style='background:#f8fafc;border:1px solid #cbd5e1;border-radius:10px;padding:12px;font-size:13px;'>"
                            f"<strong>Admin Resolution Note:</strong> {inc.resolution_notes or 'Reviewed by ANNA SETHU Admin.'}</p>"
                        ),
                        text_body=(
                            f"Dear {rec_org.name},\n\n"
                            f"Your food issue report ({inc.issue_category}) is now {inc.complaint_status}.\n"
                            f"Admin Note: {inc.resolution_notes or 'Reviewed by ANNA SETHU Admin.'}"
                        ),
                    )
            return inc
    raise HTTPException(status_code=404, detail="Incident not found")


@app.post("/incidents/{incident_id}/resolve", response_model=Incident)
def resolve_incident(incident_id: str, payload: ResolveIncidentRequest):
    for inc in store.incidents:
        if inc.id == incident_id:
            inc.resolved = True
            inc.resolution_notes = payload.resolution_notes
            inc.resolved_at = datetime.now(timezone.utc)
            store.sync_incident(inc)
            return inc
    raise HTTPException(status_code=404, detail="Incident not found")


@app.post("/donations/cleanup-expired")
def cleanup_expired_donations():
    _expire_past_deadlines()
    cleaned = 0
    for d in store.donations.values():
        if d.safety_status == SafetyStatus.rejected and d.listing_status in (
            ListingStatus.available,
            ListingStatus.partially_claimed,
        ):
            d.listing_status = ListingStatus.cancelled
            store.sync_donation(d)
            cleaned += 1
        elif d.listing_status == ListingStatus.expired:
            cleaned += 1
    return {"cleaned_count": cleaned, "message": f"Cleaned up {cleaned} expired or rejected listings."}


# --- Impact Analytics ---
@app.get("/analytics/impact")
def get_impact_analytics():
    _expire_past_deadlines()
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


@app.post("/deliveries/{delivery_id}/location", response_model=Delivery)
def update_delivery_location(delivery_id: str, payload: UpdateLocationRequest):
    delivery = store.deliveries.get(delivery_id)
    if not delivery:
        raise HTTPException(status_code=404, detail="Delivery not found")
    delivery.volunteer_lat = payload.lat
    delivery.volunteer_lng = payload.lng
    if payload.vehicle:
        delivery.volunteer_vehicle = payload.vehicle
    store.sync_delivery(delivery)
    return delivery


@app.post("/deliveries/{delivery_id}/assign-volunteer", response_model=Delivery)
def assign_volunteer_rider(
    delivery_id: str,
    volunteer_name: str = "Student Volunteer (Demo)",
    volunteer_upi_id: str = "",
):
    delivery = store.deliveries.get(delivery_id)
    if not delivery:
        raise HTTPException(status_code=404, detail="Delivery not found")
    delivery.volunteer_name = volunteer_name
    if volunteer_upi_id.strip():
        delivery.volunteer_upi_id = volunteer_upi_id.strip()
    delivery.transport_mode = TransportMode.volunteer_courier
    if delivery.rider_fee_inr <= 0:
        delivery.rider_fee_inr = round(25.0 + delivery.est_distance_km * 8.0, 0)
        delivery.payment_status = "unpaid"
    store.sync_delivery(delivery)
    return delivery


@app.post("/deliveries/{delivery_id}/volunteer-upi", response_model=Delivery)
def update_delivery_volunteer_upi(delivery_id: str, upi_id: str):
    delivery = store.deliveries.get(delivery_id)
    if not delivery:
        raise HTTPException(status_code=404, detail="Delivery not found")
    delivery.volunteer_upi_id = upi_id.strip() or None
    store.sync_delivery(delivery)
    return delivery


@app.get("/payments/config", response_model=PaymentConfig)
def get_payment_config():
    return store.payment_config


@app.post("/payments/config", response_model=PaymentConfig)
def update_payment_config(payload: PaymentConfig):
    if payload.distance_mode not in ("one_way", "round_trip"):
        raise HTTPException(status_code=400, detail="distance_mode must be 'one_way' or 'round_trip'")
    store.payment_config = payload
    return store.payment_config


@app.post("/deliveries/{delivery_id}/payment-status", response_model=Delivery)
async def admin_update_payment_status(delivery_id: str, payload: UpdatePaymentStatusRequest):
    allowed = ("Pending", "Eligible", "Processing", "Paid", "Failed")
    if payload.payment_status not in allowed:
        raise HTTPException(status_code=400, detail=f"payment_status must be one of {allowed}")
    with store.lock:
        delivery = store.deliveries.get(delivery_id)
        if not delivery:
            raise HTTPException(status_code=404, detail="Delivery not found")
        if delivery.payment_status in ("Paid", "paid_upi", "paid_cash") and payload.payment_status == "Paid":
            raise HTTPException(
                status_code=400,
                detail="Payment already completed for this delivery (duplicate transaction blocked).",
            )
        if payload.payment_status == "Paid" and delivery.status != DeliveryStatus.completed:
            raise HTTPException(
                status_code=400,
                detail="Cannot mark Paid before verified collection and NGO handover confirmation.",
            )
        delivery.payment_status = payload.payment_status
        if payload.utr_number:
            delivery.utr_number = payload.utr_number.strip()
        if payload.payment_status == "Paid":
            delivery.paid_at = datetime.now(timezone.utc)
        store.sync_delivery(delivery)

    if payload.payment_status == "Paid":
        payer_label = (
            delivery.recipient_name
            if delivery.rider_payer == "recipient"
            else (delivery.donor_name if delivery.rider_payer == "donor" else "ANNA SETHU Admin")
        )
        await _send_payment_emails(delivery, payer_label, "Admin Verified Transfer")
    return delivery


@app.post("/deliveries/{delivery_id}/mark-paid", response_model=Delivery)
async def mark_delivery_paid(delivery_id: str, payload: MarkPaidRequest):
    with store.lock:
        delivery = store.deliveries.get(delivery_id)
        if not delivery:
            raise HTTPException(status_code=404, detail="Delivery not found")
        if delivery.payment_status in ("Paid", "paid_upi", "paid_cash"):
            raise HTTPException(
                status_code=400,
                detail="Payment already completed for this delivery (duplicate transaction blocked).",
            )
        if delivery.status in (DeliveryStatus.pending_approval, DeliveryStatus.reserved):
            raise HTTPException(
                status_code=400,
                detail="Rider payout is unlocked only after the food has been picked up.",
            )
        if payload.payment_method not in ("payer_submitted", "paid_upi", "paid_cash"):
            raise HTTPException(status_code=400, detail="Invalid payment method")

        utr = (payload.utr_number or "").strip()
        if payload.payment_method == "payer_submitted" and utr.upper() != "CASH" and len(utr) < 4:
            raise HTTPException(
                status_code=400,
                detail="Please enter at least the last 4 digits of your UPI Transaction / UTR ID.",
            )

        if utr:
            delivery.utr_number = utr
        delivery.payment_status = payload.payment_method
        if payload.payment_method in ("paid_upi", "paid_cash"):
            delivery.paid_at = datetime.now(timezone.utc)
        store.sync_delivery(delivery)

    if payload.payment_method in ("paid_upi", "paid_cash"):
        payer_label = delivery.recipient_name if delivery.rider_payer == "recipient" else delivery.donor_name
        method_label = "UPI Transfer" if payload.payment_method == "paid_upi" else "Cash on Handover"
        await _send_payment_emails(delivery, payer_label, method_label)
    return delivery
