import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import { LocateFixed, MapPin, Search } from "lucide-react";
import { geocodeIndianAddress } from "../utils/geo";

interface LocationPickerMapProps {
  city: string;
  address: string;
  lat: number | null;
  lng: number | null;
  onChange: (lat: number, lng: number) => void;
  onToast: (msg: string) => void;
}

export function LocationPickerMap({
  city,
  address,
  lat,
  lng,
  onChange,
  onToast,
}: LocationPickerMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const [locating, setLocating] = useState(false);

  const hasCoords = typeof lat === "number" && typeof lng === "number";

  useEffect(() => {
    if (!containerRef.current) return;
    if (mapRef.current) return;

    const initialCenter: [number, number] = hasCoords
      ? [lat!, lng!]
      : [20.5937, 78.9629];
    const map = L.map(containerRef.current, {
      center: initialCenter,
      zoom: hasCoords ? 15 : 5,
      zoomControl: true,
    });

    L.tileLayer(
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}",
      { attribution: "&copy; Esri World Street Map", maxZoom: 19 }
    ).addTo(map);

    map.on("click", (e: L.LeafletMouseEvent) => {
      onChange(
        Number(e.latlng.lat.toFixed(6)),
        Number(e.latlng.lng.toFixed(6))
      );
    });

    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !hasCoords) return;

    const pos: [number, number] = [lat!, lng!];
    if (markerRef.current) {
      markerRef.current.setLatLng(pos);
    } else {
      const icon = L.divIcon({
        className: "picker-pin",
        html: `<div style="width:26px;height:26px;border-radius:9999px;background:#059669;border:3px solid #ffffff;box-shadow:0 3px 10px rgba(0,0,0,0.35);"></div>`,
        iconSize: [26, 26],
        iconAnchor: [13, 13],
      });
      const marker = L.marker(pos, { icon, draggable: true }).addTo(map);
      marker.on("dragend", () => {
        const ll = marker.getLatLng();
        onChange(Number(ll.lat.toFixed(6)), Number(ll.lng.toFixed(6)));
      });
      markerRef.current = marker;
    }
    map.setView(pos, Math.max(map.getZoom(), 15));
  }, [lat, lng, hasCoords, onChange]);

  const handleDetectGps = () => {
    if (!("geolocation" in navigator)) {
      onToast("Geolocation is not supported by your browser.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        onChange(
          Number(pos.coords.latitude.toFixed(6)),
          Number(pos.coords.longitude.toFixed(6))
        );
        onToast("Exact GPS location pinned on map!");
      },
      () => {
        // Fallback to fast network/Wi-Fi location
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            setLocating(false);
            onChange(
              Number(pos.coords.latitude.toFixed(6)),
              Number(pos.coords.longitude.toFixed(6))
            );
            onToast("Location pinned on map! Drag the pin if you want to fine-tune.");
          },
          () => {
            setLocating(false);
            onToast("Could not detect GPS. Click on the map to drop your exact pin.");
          },
          { enableHighAccuracy: false, maximumAge: 15000, timeout: 15000 }
        );
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 }
    );
  };

  const handleFindAddress = async () => {
    if (!city.trim() && !address.trim()) {
      onToast("Enter your City or Address first.");
      return;
    }
    setLocating(true);
    const coords = await geocodeIndianAddress(city, address);
    setLocating(false);
    onChange(Number(coords.lat.toFixed(6)), Number(coords.lng.toFixed(6)));
    onToast("Address found! Drag the pin if needed for exact building placement.");
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
          <MapPin className="h-4 w-4 text-emerald-600" />
          <span>Pin Your Exact Location on Map</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            disabled={locating}
            onClick={handleDetectGps}
            className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            <LocateFixed className="h-3.5 w-3.5" />
            {locating ? "Locating..." : "Use My Current GPS"}
          </button>
          <button
            type="button"
            disabled={locating}
            onClick={handleFindAddress}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
          >
            <Search className="h-3.5 w-3.5" />
            Find Typed Address
          </button>
        </div>
      </div>

      <div
        ref={containerRef}
        className="h-44 w-full overflow-hidden rounded-xl border border-slate-200 bg-white"
      />

      <p className="text-[11px] text-slate-500">
        {hasCoords
          ? `Pinned Coordinates: ${lat!.toFixed(5)}, ${lng!.toFixed(5)} (Click map or drag pin to adjust)`
          : "Tap 'Use My Current GPS' or click directly on the map to pin your exact location."}
      </p>
    </div>
  );
}
