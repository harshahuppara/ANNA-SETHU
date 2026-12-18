import threading
from datetime import datetime, timedelta, timezone
from typing import Any
from app.config import SUPABASE_KEY, SUPABASE_URL
from app.models import (
    Delivery,
    DeliveryStatus,
    Donation,
    FoodCategory,
    Incident,
    ListingStatus,
    Organization,
    OrgRole,
    OrgType,
    RecipientNeed,
    SafetyStatus,
    TransportMode,
)


class DemoStore:
    """In-memory Mysuru demo store so the prototype works immediately without external DB setup."""

    def __init__(self) -> None:
        self.lock = threading.RLock()
        self.otp_codes: dict[str, dict] = {}
        self.verified_phones: set[str] = set()
        self.organizations: dict[str, Organization] = {}
        self.donations: dict[str, Donation] = {}
        self.needs: dict[str, RecipientNeed] = {}
        self.deliveries: dict[str, Delivery] = {}
        self.incidents: list[Incident] = []
        self.supabase: Any = None
        self.supabase_connected: bool = False
        self.supabase_error: str | None = None
        self._seed()
        self._init_supabase()

    def _init_supabase(self) -> None:
        if not (SUPABASE_URL and SUPABASE_KEY):
            self.supabase_error = "SUPABASE_URL or SUPABASE_KEY env var is empty"
            return
        try:
            from supabase import create_client

            client = create_client(SUPABASE_URL, SUPABASE_KEY)
            res = client.table("organizations").select("*").execute()
            self.supabase = client
            self.supabase_connected = True

            if res.data:
                self.organizations = {r["id"]: Organization(**r) for r in res.data}
                dons = client.table("donations").select("*").execute().data or []
                self.donations = {r["id"]: Donation(**r) for r in dons}
                needs = client.table("recipient_needs").select("*").execute().data or []
                self.needs = {r["id"]: RecipientNeed(**r) for r in needs}
                dels = client.table("deliveries").select("*").execute().data or []
                self.deliveries = {r["id"]: Delivery(**r) for r in dels}
                incs = client.table("incidents").select("*").execute().data or []
                self.incidents = [Incident(**r) for r in incs]
            else:
                # Seed initial Mysuru demo data into empty Supabase tables
                for org in self.organizations.values():
                    self.sync_org(org)
                for don in self.donations.values():
                    self.sync_donation(don)
                for need in self.needs.values():
                    self.sync_need(need)
                for d in self.deliveries.values():
                    self.sync_delivery(d)
                for inc in self.incidents:
                    self.sync_incident(inc)
        except Exception as exc:
            self.supabase = None
            self.supabase_connected = False
            self.supabase_error = str(exc)

    def _upsert(self, table: str, model: Any) -> None:
        if not self.supabase:
            return
        try:
            self.supabase.table(table).upsert(model.model_dump(mode="json")).execute()
        except Exception:
            pass

    def sync_org(self, org: Organization) -> None:
        self._upsert("organizations", org)

    def sync_donation(self, donation: Donation) -> None:
        self._upsert("donations", donation)

    def sync_need(self, need: RecipientNeed) -> None:
        self._upsert("recipient_needs", need)

    def sync_delivery(self, delivery: Delivery) -> None:
        self._upsert("deliveries", delivery)

    def sync_incident(self, incident: Incident) -> None:
        self._upsert("incidents", incident)

    def atomic_deduct_donation_quantity(self, donation_id: str, qty: int) -> tuple[bool, str]:
        """Atomically validate and deduct remaining_quantity under lock (and conditional DB update)."""
        with self.lock:
            don = self.donations.get(donation_id)
            if not don:
                return False, "Donation not found"
            now = datetime.now(timezone.utc)
            if don.pickup_deadline <= now or don.listing_status == ListingStatus.expired:
                don.listing_status = ListingStatus.expired
                self.sync_donation(don)
                return False, "Food post has already expired"
            if don.listing_status not in (ListingStatus.available, ListingStatus.partially_claimed):
                return False, f"Food post is {don.listing_status.value} and cannot be approved"
            if qty > don.remaining_quantity:
                return False, f"Insufficient remaining quantity: requested {qty} {don.quantity_unit}, only {don.remaining_quantity} {don.quantity_unit} left"

            new_remaining = don.remaining_quantity - qty
            new_status = (
                ListingStatus.fully_claimed if new_remaining == 0 else ListingStatus.partially_claimed
            )

            if self.supabase:
                try:
                    res = (
                        self.supabase.table("donations")
                        .update(
                            {
                                "remaining_quantity": new_remaining,
                                "listing_status": new_status.value,
                            }
                        )
                        .eq("id", donation_id)
                        .gte("remaining_quantity", qty)
                        .execute()
                    )
                    if not res.data:
                        return False, "Concurrent approval reduced available quantity. Please refresh."
                except Exception:
                    pass

            don.remaining_quantity = new_remaining
            don.listing_status = new_status
            self.sync_donation(don)
            return True, ""

    def _seed(self) -> None:
        now = datetime.now(timezone.utc)

        orgs = [
            Organization(
                id="org-donor-1",
                name="Hotel Grand Mysore",
                role=OrgRole.donor,
                org_type=OrgType.hotel,
                address="Sayyaji Rao Road, Mysuru",
                city="Mysuru",
                latitude=12.3072,
                longitude=76.6531,
                contact_phone="+919845011223",
                verified=True,
                reliability_score=0.96,
                pickup_capable=True,
                created_at=now - timedelta(days=14),
            ),
            Organization(
                id="org-donor-2",
                name="Royal Mysuru Bakery",
                role=OrgRole.donor,
                org_type=OrgType.bakery,
                address="Devaraja Urs Road, Mysuru",
                city="Mysuru",
                latitude=12.3095,
                longitude=76.6478,
                contact_phone="+919845022334",
                verified=True,
                reliability_score=0.94,
                pickup_capable=False,
                created_at=now - timedelta(days=10),
            ),
            Organization(
                id="org-donor-3",
                name="SJCE Campus Cafeteria",
                role=OrgRole.donor,
                org_type=OrgType.canteen,
                address="Manasagangotri, Mysuru",
                city="Mysuru",
                latitude=12.3133,
                longitude=76.6134,
                contact_phone="+919845033445",
                verified=True,
                reliability_score=0.91,
                pickup_capable=True,
                created_at=now - timedelta(days=8),
            ),
            Organization(
                id="org-donor-4",
                name="Chamundi Convention Hall",
                role=OrgRole.donor,
                org_type=OrgType.wedding_hall,
                address="Gokulam Main Road, Mysuru",
                city="Mysuru",
                latitude=12.3265,
                longitude=76.6272,
                contact_phone="+919845044556",
                verified=True,
                reliability_score=0.89,
                pickup_capable=False,
                created_at=now - timedelta(days=6),
            ),
            Organization(
                id="org-rec-1",
                name="Asha Kirana Orphanage",
                role=OrgRole.recipient,
                org_type=OrgType.orphanage,
                address="Vijayanagar 2nd Stage, Mysuru",
                city="Mysuru",
                latitude=12.3289,
                longitude=76.6111,
                contact_phone="+919900112233",
                verified=True,
                reliability_score=0.97,
                pickup_capable=True,
                created_at=now - timedelta(days=15),
            ),
            Organization(
                id="org-rec-2",
                name="Kaveri Community Kitchen",
                role=OrgRole.recipient,
                org_type=OrgType.community_kitchen,
                address="Nazarbad, Mysuru",
                city="Mysuru",
                latitude=12.3046,
                longitude=76.6662,
                contact_phone="+919900223344",
                verified=True,
                reliability_score=0.93,
                pickup_capable=True,
                created_at=now - timedelta(days=12),
            ),
            Organization(
                id="org-rec-3",
                name="Seva Shelter Home",
                role=OrgRole.recipient,
                org_type=OrgType.shelter,
                address="Kuvempunagar, Mysuru",
                city="Mysuru",
                latitude=12.2889,
                longitude=76.6256,
                contact_phone="+919900334455",
                verified=True,
                reliability_score=0.90,
                pickup_capable=False,
                created_at=now - timedelta(days=9),
            ),
        ]
        for org in orgs:
            self.organizations[org.id] = org

        donations = [
            Donation(
                id="don-101",
                donor_id="org-donor-1",
                donor_name="Hotel Grand Mysore (Demo)",
                donor_address="Sayyaji Rao Road, Mysuru",
                donor_lat=12.3072,
                donor_lng=76.6531,
                contact_phone="+919845011223",
                food_name="Vegetarian South Indian Meal & Dal Trays",
                category=FoodCategory.cooked_veg,
                total_quantity=40,
                remaining_quantity=40,
                prep_time=now - timedelta(hours=1),
                pickup_deadline=now + timedelta(hours=3),
                storage_instructions="Kept hot above 65°C in insulated steel containers",
                image_url="https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=600&auto=format&fit=crop",
                safety_status=SafetyStatus.approved,
                listing_status=ListingStatus.available,
                created_at=now - timedelta(minutes=40),
            ),
            Donation(
                id="don-102",
                donor_id="org-donor-4",
                donor_name="Chamundi Convention Hall (Demo)",
                donor_address="Gokulam Main Road, Mysuru",
                donor_lat=12.3265,
                donor_lng=76.6272,
                contact_phone="+919845044556",
                food_name="Packed Wedding Veg Biryani Meal Boxes",
                category=FoodCategory.cooked_veg,
                total_quantity=120,
                remaining_quantity=85,
                prep_time=now - timedelta(hours=1, minutes=30),
                pickup_deadline=now + timedelta(hours=2, minutes=30),
                storage_instructions="Sealed foil meal boxes; keep covered and serve warm",
                image_url="https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?w=600&auto=format&fit=crop",
                safety_status=SafetyStatus.approved,
                listing_status=ListingStatus.partially_claimed,
                created_at=now - timedelta(hours=1),
            ),
            Donation(
                id="don-103",
                donor_id="org-donor-2",
                donor_name="Royal Mysuru Bakery (Demo)",
                donor_address="Devaraja Urs Road, Mysuru",
                donor_lat=12.3095,
                donor_lng=76.6478,
                contact_phone="+919845022334",
                food_name="Assorted Packaged Bread Loaves & Milk Buns",
                category=FoodCategory.bakery,
                total_quantity=25,
                remaining_quantity=25,
                prep_time=now - timedelta(hours=4),
                pickup_deadline=now + timedelta(hours=18),
                storage_instructions="Packaged in food-safe poly bags; dry ambient storage",
                image_url="https://images.unsplash.com/photo-1509440159596-0249088772ff?w=600&auto=format&fit=crop",
                is_discounted_sale=True,
                price_inr=20.0,
                safety_status=SafetyStatus.approved,
                listing_status=ListingStatus.available,
                created_at=now - timedelta(minutes=20),
            ),
            Donation(
                id="don-104",
                donor_id="org-donor-3",
                donor_name="SJCE Campus Cafeteria (Demo)",
                donor_address="Manasagangotri, Mysuru",
                donor_lat=12.3133,
                donor_lng=76.6134,
                contact_phone="+919845033445",
                food_name="Surplus Hostel Lunch (Rice, Sambar & Curd)",
                category=FoodCategory.cooked_veg,
                total_quantity=60,
                remaining_quantity=60,
                prep_time=now - timedelta(hours=1),
                pickup_deadline=now + timedelta(hours=3, minutes=30),
                storage_instructions="Stored in clean stainless steel vessels",
                image_url="https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=600&auto=format&fit=crop",
                safety_status=SafetyStatus.pending_review,
                listing_status=ListingStatus.available,
                created_at=now - timedelta(minutes=15),
            ),
            Donation(
                id="don-105",
                donor_id="org-donor-1",
                donor_name="Hotel Grand Mysore (Demo)",
                donor_address="Sayyaji Rao Road, Mysuru",
                donor_lat=12.3072,
                donor_lng=76.6531,
                contact_phone="+919845011223",
                food_name="Morning Breakfast Idli & Pongal Trays",
                category=FoodCategory.cooked_veg,
                total_quantity=50,
                remaining_quantity=0,
                prep_time=now - timedelta(hours=8),
                pickup_deadline=now - timedelta(hours=4),
                storage_instructions="Hot box containers",
                safety_status=SafetyStatus.approved,
                listing_status=ListingStatus.completed,
                created_at=now - timedelta(hours=8),
            ),
        ]
        for don in donations:
            self.donations[don.id] = don

        needs = [
            RecipientNeed(
                id="need-1",
                recipient_id="org-rec-1",
                recipient_name="Asha Kirana Orphanage (Demo)",
                category_preference=FoodCategory.cooked_veg,
                quantity_needed=35,
                beneficiaries_count=35,
                urgency_level=0.92,
                needed_by=now + timedelta(hours=3),
                pickup_capable=True,
                created_at=now - timedelta(hours=2),
            ),
            RecipientNeed(
                id="need-2",
                recipient_id="org-rec-2",
                recipient_name="Kaveri Community Kitchen (Demo)",
                category_preference=None,
                quantity_needed=30,
                beneficiaries_count=30,
                urgency_level=0.82,
                needed_by=now + timedelta(hours=4),
                pickup_capable=True,
                created_at=now - timedelta(hours=1),
            ),
            RecipientNeed(
                id="need-3",
                recipient_id="org-rec-3",
                recipient_name="Seva Shelter Home (Demo)",
                category_preference=None,
                quantity_needed=20,
                beneficiaries_count=20,
                urgency_level=0.76,
                needed_by=now + timedelta(hours=5),
                pickup_capable=False,
                created_at=now - timedelta(hours=1),
            ),
        ]
        for n in needs:
            self.needs[n.id] = n

        deliveries = [
            Delivery(
                id="del-201",
                donation_id="don-102",
                food_name="Packed Wedding Veg Biryani Meal Boxes",
                donor_id="org-donor-4",
                donor_name="Chamundi Convention Hall (Demo)",
                donor_phone="+919845044556",
                donor_lat=12.3265,
                donor_lng=76.6272,
                recipient_id="org-rec-1",
                recipient_name="Asha Kirana Orphanage (Demo)",
                recipient_phone="+919900112233",
                recipient_lat=12.3289,
                recipient_lng=76.6111,
                quantity_claimed=35,
                beneficiaries_count=35,
                transport_mode=TransportMode.recipient_pickup,
                pickup_otp="FB-4921",
                est_distance_km=2.32,
                est_travel_minutes=7,
                est_fuel_cost_inr=16.9,
                status=DeliveryStatus.reserved,
                created_at=now - timedelta(minutes=25),
            ),
            Delivery(
                id="del-202",
                donation_id="don-105",
                food_name="Morning Breakfast Idli & Pongal Trays",
                donor_id="org-donor-1",
                donor_name="Hotel Grand Mysore (Demo)",
                donor_phone="+919845011223",
                donor_lat=12.3072,
                donor_lng=76.6531,
                recipient_id="org-rec-2",
                recipient_name="Kaveri Community Kitchen (Demo)",
                recipient_phone="+919900223344",
                recipient_lat=12.3046,
                recipient_lng=76.6662,
                quantity_claimed=50,
                beneficiaries_count=48,
                portions_confirmed=50,
                transport_mode=TransportMode.recipient_pickup,
                pickup_otp="FB-7104",
                est_distance_km=1.91,
                est_travel_minutes=6,
                est_fuel_cost_inr=13.9,
                status=DeliveryStatus.completed,
                created_at=now - timedelta(hours=7),
                picked_up_at=now - timedelta(hours=6, minutes=30),
                completed_at=now - timedelta(hours=6),
            ),
        ]
        for d in deliveries:
            self.deliveries[d.id] = d

        self.incidents.append(
            Incident(
                id="inc-1",
                delivery_id="del-202",
                donation_id="don-105",
                reported_by="Kaveri Community Kitchen (Demo)",
                reason="Minor packaging dent",
                notes="One steel lid was slightly loose; food itself was hot and safe.",
                created_at=now - timedelta(hours=5),
            )
        )


store = DemoStore()
