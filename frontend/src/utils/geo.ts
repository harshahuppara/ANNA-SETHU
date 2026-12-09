export const KNOWN_CITY_COORDS: Record<string, { lat: number; lng: number }> = {
  mysuru: { lat: 12.2958, lng: 76.6394 },
  mysore: { lat: 12.2958, lng: 76.6394 },
  shivamogga: { lat: 13.9299, lng: 75.5681 },
  shimoga: { lat: 13.9299, lng: 75.5681 },
  bengaluru: { lat: 12.9716, lng: 77.5946 },
  bangalore: { lat: 12.9716, lng: 77.5946 },
  mandya: { lat: 12.5218, lng: 76.8951 },
  hassan: { lat: 13.0033, lng: 76.1004 },
  mangaluru: { lat: 12.9141, lng: 74.856 },
  hubballi: { lat: 15.3647, lng: 75.124 },
  mumbai: { lat: 19.076, lng: 72.8777 },
  delhi: { lat: 28.6139, lng: 77.209 },
  chennai: { lat: 13.0827, lng: 80.2707 },
  hyderabad: { lat: 17.385, lng: 78.4867 },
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
  const lowerAddr = address.toLowerCase();
  const lowerCity = city.trim().toLowerCase();
  if (lowerCity.includes("mysur") || lowerCity.includes("mysore")) {
    for (const [key, coords] of Object.entries(MYSURU_AREAS)) {
      if (lowerAddr.includes(key)) {
        return coords;
      }
    }
  }
  const base = KNOWN_CITY_COORDS[lowerCity] || { lat: 13.9299, lng: 75.5681 };
  return {
    lat: Number((base.lat + (Math.random() - 0.5) * 0.025).toFixed(4)),
    lng: Number((base.lng + (Math.random() - 0.5) * 0.025).toFixed(4)),
  };
}

export async function geocodeIndianAddress(
  city: string,
  address: string
): Promise<{ lat: number; lng: number }> {
  const query = `${address}, ${city}, India`.trim();
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(
        query
      )}`,
      { signal: controller.signal }
    );
    clearTimeout(timer);
    if (res.ok) {
      const data = (await res.json()) as { lat: string; lon: string }[];
      if (data.length > 0) {
        return {
          lat: Number(Number(data[0].lat).toFixed(5)),
          lng: Number(Number(data[0].lon).toFixed(5)),
        };
      }
    }
  } catch {
    // Fallback to local city/area coordinates
  }
  return resolveIndianLocation(city, address);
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
