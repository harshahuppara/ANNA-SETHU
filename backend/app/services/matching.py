from datetime import datetime, timezone
from app.models import (
    Donation,
    ListingStatus,
    MatchBreakdown,
    MatchRecommendation,
    Organization,
    RecipientNeed,
    SafetyStatus,
    TransportMode,
)
from app.services.cost_calculator import estimate_road_route


def rank_recipients_for_donation(
    donation: Donation,
    recipients: list[Organization],
    needs: list[RecipientNeed],
) -> list[MatchRecommendation]:
    """
    Transparent rule-based matching engine:
    Match Score = 100 * (0.30*Urgency + 0.25*Distance + 0.20*QuantityFit + 0.15*TimeFit + 0.10*Reliability)
    """
    now = datetime.now(timezone.utc)

    # Filter out unavailable, expired, or unapproved donations
    if donation.safety_status != SafetyStatus.approved:
        return []
    if donation.listing_status not in (ListingStatus.available, ListingStatus.partially_claimed):
        return []
    if donation.remaining_quantity <= 0 or donation.pickup_deadline <= now:
        return []

    needs_by_recipient = {n.recipient_id: n for n in needs}
    recommendations: list[MatchRecommendation] = []

    for rec in recipients:
        need = needs_by_recipient.get(rec.id)
        # Skip if category preference strictly mismatches when specified
        if need and need.category_preference and need.category_preference != donation.category:
            continue

        road_km, travel_mins, fuel_inr = estimate_road_route(
            donation.donor_lat,
            donation.donor_lng,
            rec.latitude,
            rec.longitude,
        )

        # 1. Urgency (0..1)
        urgency = need.urgency_level if need else 0.65

        # 2. Distance suitability (0..1): 1.0 at <=1km, 0.0 at >=15km
        distance_score = max(0.0, min(1.0, 1.0 - (road_km / 15.0)))

        # 3. Quantity compatibility (0..1)
        desired_qty = need.quantity_needed if need else min(30, donation.remaining_quantity)
        ratio = min(donation.remaining_quantity, desired_qty) / max(donation.remaining_quantity, desired_qty)
        quantity_fit = round(max(0.2, ratio), 2)

        # 4. Pickup-time compatibility (0..1)
        hours_left = (donation.pickup_deadline - now).total_seconds() / 3600.0
        if hours_left * 60 <= travel_mins + 10:
            time_fit = 0.15
        elif hours_left >= 2.0:
            time_fit = 0.95
        else:
            time_fit = 0.78

        # 5. Historical reliability (0..1)
        reliability = max(0.0, min(1.0, rec.reliability_score))

        score = 100.0 * (
            0.30 * urgency
            + 0.25 * distance_score
            + 0.20 * quantity_fit
            + 0.15 * time_fit
            + 0.10 * reliability
        )

        explanations: list[str] = []
        if road_km <= 4.0:
            explanations.append(f"Nearby recipient ({road_km} km approx. road distance)")
        else:
            explanations.append(f"Within city radius ({road_km} km approx. road distance)")

        if urgency >= 0.75:
            explanations.append("High-priority food requirement")
        if quantity_fit >= 0.65:
            explanations.append(f"Matches current demand (~{desired_qty} portions)")
        if time_fit >= 0.75:
            explanations.append("Collection possible well before pickup deadline")

        transport = (
            TransportMode.recipient_pickup
            if rec.pickup_capable
            else TransportMode.volunteer_courier
        )

        pooled_note = None
        if road_km > 3.0 and donation.remaining_quantity >= 40:
            pooled_note = (
                f"Pooled-trip eligible: combine with nearby recipient stops to save ~₹{round(fuel_inr * 0.35)} fuel."
            )

        recommendations.append(
            MatchRecommendation(
                donation_id=donation.id,
                recipient_id=rec.id,
                recipient_name=rec.name,
                recipient_address=rec.address,
                recipient_lat=rec.latitude,
                recipient_lng=rec.longitude,
                recipient_phone=rec.contact_phone,
                match_score=round(score, 1),
                breakdown=MatchBreakdown(
                    urgency=round(urgency, 2),
                    distance=round(distance_score, 2),
                    quantity_fit=round(quantity_fit, 2),
                    time_fit=round(time_fit, 2),
                    reliability=round(reliability, 2),
                ),
                explanations=explanations,
                est_road_distance_km=road_km,
                est_travel_minutes=travel_mins,
                est_fuel_cost_inr=fuel_inr,
                recommended_transport=transport,
                pooled_trip_note=pooled_note,
            )
        )

    recommendations.sort(key=lambda r: r.match_score, reverse=True)
    return recommendations
