import math
from app.config import FUEL_PRICE_INR, VEHICLE_EFFICIENCY_KM_PER_L


def haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    """Calculate straight-line Haversine distance in kilometers."""
    r = 6371.0
    d_lat = math.radians(lat2 - lat1)
    d_lng = math.radians(lng2 - lng1)
    a = (
        math.sin(d_lat / 2) ** 2
        + math.cos(math.radians(lat1))
        * math.cos(math.radians(lat2))
        * math.sin(d_lng / 2) ** 2
    )
    return 2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def estimate_road_route(lat1: float, lng1: float, lat2: float, lng2: float) -> tuple[float, int, float]:
    """
    Estimate approximate road distance (km), travel time (mins), and fuel cost (INR).
    Applies a 1.32x urban road-network multiplier over straight-line distance so
    straight-line distance is never presented as road distance.
    """
    straight_km = haversine_km(lat1, lng1, lat2, lng2)
    road_km = round(max(0.6, straight_km * 1.32), 2)
    # Assume ~22 km/h average urban speed in Mysuru
    travel_minutes = max(4, round((road_km / 22.0) * 60))
    fuel_cost_inr = round((road_km / VEHICLE_EFFICIENCY_KM_PER_L) * FUEL_PRICE_INR, 1)
    return road_km, travel_minutes, fuel_cost_inr
