export const CITY_COORDS: Record<string, { lat: number; lng: number }> = {
  Mysuru: { lat: 12.2958, lng: 76.6394 },
  Bengaluru: { lat: 12.9716, lng: 77.5946 },
  Mandya: { lat: 12.5218, lng: 76.8951 },
  Hassan: { lat: 13.0033, lng: 76.1004 },
  Mumbai: { lat: 19.076, lng: 72.8777 },
  Delhi: { lat: 28.6139, lng: 77.209 },
};

const MYSURU_AREAS: Record<string, { lat: number; lng: number }> = {
  vijayanagar: { lat: 12.3289, lng: 76.6111 },
  gokulam: { lat: 12.3265, lng: 76.6272 },
  kuvempunagar: { lat: 12.2889, lng: 76.6256 },
  nazarbad: { lat: 12.3046, lng: 76.6662 },
  sayyaji: { lat: 12.3072, lng: 76.6531 },
  devaraja: { lat: 12.3095, lng: 76.6478 },
  manasagangotri: { lat: 12.3133, lng: 76.6134 },
  hebbal: { lat: 12.3532, lng: 76.6105 },
  saraswathipuram: { lat: 12.3009, lng: 76.6318 },
  chamundi: { lat: 12.2725, lng: 76.6708 },
};

export function resolveIndianLocation(city: string, address: string) {
  const lower = address.toLowerCase();
  if (city === "Mysuru") {
    for (const [key, coords] of Object.entries(MYSURU_AREAS)) {
      if (lower.includes(key)) {
        return coords;
      }
    }
  }
  const base = CITY_COORDS[city] || CITY_COORDS.Mysuru;
  return {
    lat: Number((base.lat + (Math.random() - 0.5) * 0.025).toFixed(4)),
    lng: Number((base.lng + (Math.random() - 0.5) * 0.025).toFixed(4)),
  };
}

export function estimateRoadRoute(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
) {
  const R = 6371.0;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const straightKm = 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const distanceKm = Number(Math.max(0.6, straightKm * 1.32).toFixed(2));
  const travelMins = Math.max(4, Math.round((distanceKm / 22.0) * 60));
  const fuelCostInr = Number(((distanceKm / 14.0) * 102.0).toFixed(1));
  return { distanceKm, travelMins, fuelCostInr };
}
