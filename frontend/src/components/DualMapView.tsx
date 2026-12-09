import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import { MapPin, Navigation } from "lucide-react";
import type { Organization } from "../types";

interface RoutePoint {
  lat: number;
  lng: number;
  label: string;
}

interface DualMapViewProps {
  organizations: Organization[];
  selectedOrigin?: RoutePoint | null;
  selectedDestination?: RoutePoint | null;
  routeSummary?: {
    distanceKm: number;
    travelMins: number;
    fuelCostInr: number;
  } | null;
  onSelectOrg?: (org: Organization) => void;
  heightClass?: string;
}

declare global {
  interface Window {
    google?: {
      maps: {
        Map: new (el: HTMLElement, opts: Record<string, unknown>) => unknown;
        Marker: new (opts: Record<string, unknown>) => {
          addListener: (ev: string, cb: () => void) => void;
        };
        Polyline: new (opts: Record<string, unknown>) => void;
        InfoWindow: new (opts: Record<string, unknown>) => {
          open: (map: unknown, marker: unknown) => void;
        };
        SymbolPath: { CIRCLE: unknown };
      };
    };
  }
}

export function DualMapView({
  organizations,
  selectedOrigin,
  selectedDestination,
  routeSummary,
  onSelectOrg,
  heightClass = "h-[380px]",
}: DualMapViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const leafletMapRef = useRef<L.Map | null>(null);
  const [mapMode, setMapMode] = useState<"google" | "osm">("osm");
  const googleApiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;

  useEffect(() => {
    let cancelled = false;

    const initGoogle = async () => {
      if (!googleApiKey || !containerRef.current) return false;
      try {
        if (!window.google?.maps) {
          await new Promise<void>((resolve, reject) => {
            const script = document.createElement("script");
            script.src = `https://maps.googleapis.com/maps/api/js?key=${googleApiKey}`;
            script.async = true;
            script.onload = () => resolve();
            script.onerror = () => reject(new Error("Google Maps failed to load"));
            document.head.appendChild(script);
          });
        }
        if (cancelled || !window.google?.maps || !containerRef.current) return false;

        const center = selectedOrigin
          ? { lat: selectedOrigin.lat, lng: selectedOrigin.lng }
          : { lat: 12.308, lng: 76.64 };

        const gmap = new window.google.maps.Map(containerRef.current, {
          center,
          zoom: 12,
          mapTypeControl: true,
          streetViewControl: false,
        });

        organizations.forEach((org) => {
          const isDonor = org.role === "donor";
          const marker = new window.google!.maps.Marker({
            position: { lat: org.latitude, lng: org.longitude },
            map: gmap,
            title: org.name,
            icon: {
              path: window.google!.maps.SymbolPath.CIRCLE,
              scale: 9,
              fillColor: isDonor ? "#059669" : "#2563eb",
              fillOpacity: 1,
              strokeColor: "#ffffff",
              strokeWeight: 2,
            },
          });
          const info = new window.google!.maps.InfoWindow({
            content: `<div style="font-size:12px;"><strong>${org.name}</strong><br/>${org.address}<br/>${org.contact_phone}</div>`,
          });
          marker.addListener("click", () => {
            info.open(gmap, marker);
            onSelectOrg?.(org);
          });
        });

        if (selectedOrigin && selectedDestination) {
          new window.google.maps.Polyline({
            path: [
              { lat: selectedOrigin.lat, lng: selectedOrigin.lng },
              { lat: selectedDestination.lat, lng: selectedDestination.lng },
            ],
            geodesic: true,
            strokeColor: "#10b981",
            strokeOpacity: 0.9,
            strokeWeight: 4,
            map: gmap,
          });
        }

        setMapMode("google");
        return true;
      } catch {
        return false;
      }
    };

    const initLeaflet = () => {
      if (!containerRef.current) return;
      if (leafletMapRef.current) {
        leafletMapRef.current.remove();
        leafletMapRef.current = null;
      }

      const center: [number, number] = selectedOrigin
        ? [selectedOrigin.lat, selectedOrigin.lng]
        : [12.308, 76.64];

      const map = L.map(containerRef.current, {
        center,
        zoom: 13,
        zoomControl: true,
      });

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap contributors",
        maxZoom: 19,
      }).addTo(map);

      organizations.forEach((org) => {
        const isDonor = org.role === "donor";
        const marker = L.circleMarker([org.latitude, org.longitude], {
          radius: 9,
          fillColor: isDonor ? "#059669" : "#2563eb",
          color: "#ffffff",
          weight: 2.5,
          opacity: 1,
          fillOpacity: 0.95,
        }).addTo(map);

        marker.bindPopup(
          `<div style="min-width:160px">
            <div style="font-weight:700;font-size:13px;color:#0f172a">${org.name}</div>
            <div style="font-size:11px;color:#475569;margin-top:2px">${org.org_type.toUpperCase()} • ${org.address}, ${org.city}</div>
            <div style="font-size:11px;color:#059669;margin-top:4px;font-weight:600">${org.contact_phone}</div>
          </div>`
        );
        marker.on("click", () => onSelectOrg?.(org));
      });

      if (selectedOrigin && selectedDestination) {
        const line = L.polyline(
          [
            [selectedOrigin.lat, selectedOrigin.lng],
            [selectedDestination.lat, selectedDestination.lng],
          ],
          { color: "#10b981", weight: 4, dashArray: "8 6" }
        ).addTo(map);
        map.fitBounds(line.getBounds().pad(0.35));
      }

      leafletMapRef.current = map;
      setMapMode("osm");
    };

    (async () => {
      const ok = await initGoogle();
      if (!ok && !cancelled) {
        initLeaflet();
      }
    })();

    return () => {
      cancelled = true;
      if (leafletMapRef.current) {
        leafletMapRef.current.remove();
        leafletMapRef.current = null;
      }
    };
  }, [organizations, selectedOrigin, selectedDestination, googleApiKey, onSelectOrg]);

  return (
    <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-2.5">
        <div className="flex items-center gap-3 text-xs font-medium text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" /> Donors (Hotels/Bakeries)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-blue-600" /> Recipients (Orphanages/NGOs)
          </span>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
          <MapPin className="h-3 w-3 text-emerald-600" />
          {mapMode === "google"
            ? "Google Maps (India)"
            : "OpenStreetMap India (No API Key Fallback)"}
        </span>
      </div>

      <div ref={containerRef} className={`w-full ${heightClass}`} />

      {routeSummary && selectedOrigin && selectedDestination && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-emerald-100 bg-emerald-50/80 px-4 py-2.5 text-xs">
          <div className="flex items-center gap-2 font-semibold text-emerald-900">
            <Navigation className="h-4 w-4 text-emerald-600" />
            <span>
              {selectedOrigin.label} → {selectedDestination.label}
            </span>
          </div>
          <div className="flex items-center gap-3 font-medium text-emerald-800">
            <span>~{routeSummary.distanceKm} km (approx. road)</span>
            <span>•</span>
            <span>~{routeSummary.travelMins} mins</span>
            <span>•</span>
            <span className="rounded-md bg-white px-2 py-0.5 font-bold text-emerald-700 shadow-sm">
              Est. Fuel: ₹{routeSummary.fuelCostInr}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
