import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import { ExternalLink, Layers, MapPin, Navigation } from "lucide-react";
import type { Organization } from "../types";
import { estimateRoadRoute } from "../utils/geo";

interface RoutePoint {
  lat: number;
  lng: number;
  label: string;
}

interface DualMapViewProps {
  organizations: Organization[];
  selectedOrigin?: RoutePoint | null;
  selectedDestination?: RoutePoint | null;
  multiStops?: RoutePoint[];
  liveVehicle?: {
    lat: number;
    lng: number;
    vehicle: "bike" | "auto" | "van";
    label?: string;
  } | null;
  onRouteCoords?: (coords: [number, number][]) => void;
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
  multiStops,
  liveVehicle,
  onRouteCoords,
  routeSummary,
  onSelectOrg,
  heightClass = "h-[400px]",
}: DualMapViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const leafletMapRef = useRef<L.Map | null>(null);
  const vehicleMarkerRef = useRef<L.Marker | null>(null);
  const [mapMode, setMapMode] = useState<"google" | "voyager">("voyager");
  const [mapVersion, setMapVersion] = useState(0);
  const [satellite, setSatellite] = useState(false);
  const [liveRoute, setLiveRoute] = useState<{
    distanceKm: number;
    travelMins: number;
    fuelCostInr: number;
  } | null>(routeSummary || null);

  const googleApiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;
  const cartoApiKey = import.meta.env.VITE_CARTO_API_KEY as string | undefined;

  useEffect(() => {
    setLiveRoute(routeSummary || null);
  }, [routeSummary]);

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
          : organizations.length > 0
          ? { lat: organizations[0].latitude, lng: organizations[0].longitude }
          : { lat: 20.5937, lng: 78.9629 };

        const gmap = new window.google.maps.Map(containerRef.current, {
          center,
          zoom: 12,
          mapTypeId: satellite ? "hybrid" : "roadmap",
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
            strokeColor: "#1a73e8",
            strokeOpacity: 0.95,
            strokeWeight: 5,
            map: gmap,
          });
        }

        setMapMode("google");
        return true;
      } catch {
        return false;
      }
    };

    const initGoogleStyledLeaflet = async () => {
      if (!containerRef.current) return;
      if (leafletMapRef.current) {
        leafletMapRef.current.remove();
        leafletMapRef.current = null;
        vehicleMarkerRef.current = null;
      }

      const center: [number, number] = selectedOrigin
        ? [selectedOrigin.lat, selectedOrigin.lng]
        : organizations.length > 0
        ? [organizations[0].latitude, organizations[0].longitude]
        : [20.5937, 78.9629];

      const map = L.map(containerRef.current, {
        center,
        zoom: selectedOrigin || organizations.length > 0 ? 13 : 5,
        zoomControl: true,
      });

      // Use CARTO Voyager with key when configured, otherwise free ArcGIS World Street Map; Satellite uses Esri World Imagery
      const tileUrl = satellite
        ? "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
        : cartoApiKey
        ? `https://basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png?key=${cartoApiKey}`
        : "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}";

      L.tileLayer(tileUrl, {
        attribution: satellite
          ? "&copy; Esri World Imagery"
          : cartoApiKey
          ? "&copy; OpenStreetMap &copy; CARTO"
          : "&copy; Esri World Street Map",
        maxZoom: 19,
      }).addTo(map);

      // Plot all organizations (Donors = D, Recipients = R, Volunteers = V)
      organizations.forEach((org) => {
        const isDonor = org.role === "donor";
        const isVolunteer = org.role === "volunteer";
        const pinColor = isDonor ? "#059669" : isVolunteer ? "#9333ea" : "#1a73e8";
        const pinText = isDonor ? "D" : isVolunteer ? "V" : "R";
        const icon = L.divIcon({
          className: "custom-map-pin",
          html: `<div style="display:flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:9999px;background:${pinColor};color:#ffffff;font-weight:800;font-size:11px;border:2.5px solid #ffffff;box-shadow:0 3px 8px rgba(0,0,0,0.3);">${pinText}</div>`,
          iconSize: [28, 28],
          iconAnchor: [14, 14],
        });

        const marker = L.marker([org.latitude, org.longitude], { icon }).addTo(map);
        marker.bindPopup(
          `<div style="min-width:170px">
            <div style="font-weight:700;font-size:13px;color:#0f172a">${org.name}</div>
            <div style="font-size:11px;color:#475569;margin-top:2px">${org.role.toUpperCase()} • ${org.org_type.toUpperCase()} • ${org.address}, ${org.city}</div>
            <div style="font-size:11px;color:#059669;margin-top:4px;font-weight:600">${org.contact_phone}</div>
          </div>`
        );
        marker.on("click", () => onSelectOrg?.(org));
      });

      // Draw actual shortest road route via OSRM (supports multi-stop pooled routes!)
      const activePoints: RoutePoint[] =
        multiStops && multiStops.length >= 2
          ? multiStops
          : selectedOrigin && selectedDestination
          ? [selectedOrigin, selectedDestination]
          : [];

      if (activePoints.length >= 2) {
        let coords: [number, number][] = activePoints.map((p) => [p.lat, p.lng]);
        let computed =
          routeSummary ||
          estimateRoadRoute(
            activePoints[0].lat,
            activePoints[0].lng,
            activePoints[activePoints.length - 1].lat,
            activePoints[activePoints.length - 1].lng
          );

        try {
          const coordStr = activePoints.map((p) => `${p.lng},${p.lat}`).join(";");
          const osrmUrl = `https://router.project-osrm.org/route/v1/driving/${coordStr}?overview=full&geometries=geojson`;
          const resp = await fetch(osrmUrl);
          if (resp.ok && !cancelled) {
            const data = await resp.json();
            const route = data?.routes?.[0];
            if (route?.geometry?.coordinates?.length) {
              coords = route.geometry.coordinates.map(
                ([lng, lat]: [number, number]) => [lat, lng] as [number, number]
              );
              const km = Number((route.distance / 1000).toFixed(2));
              const mins = Math.max(2, Math.round(route.duration / 60));
              const fuel = Number(((km / 14.0) * 102.0).toFixed(1));
              computed = { distanceKm: km, travelMins: mins, fuelCostInr: fuel };
            }
          }
        } catch {
          // Keep estimated fallback route if OSRM is unreachable
        }

        if (cancelled) return;
        setLiveRoute(computed);
        onRouteCoords?.(coords);

        // White outer casing + Google-blue route line
        L.polyline(coords, {
          color: "#ffffff",
          weight: 8,
          opacity: 0.9,
        }).addTo(map);
        const routeLine = L.polyline(coords, {
          color: "#1a73e8",
          weight: 5,
          opacity: 0.95,
        }).addTo(map);

        // Floating shortest-distance label right at the route midpoint
        const midPoint = coords[Math.floor(coords.length / 2)];
        const distBadge = L.divIcon({
          className: "route-distance-pill",
          html: `<div style="white-space:nowrap;background:#0f172a;color:#ffffff;padding:4px 10px;border-radius:9999px;font-size:11px;font-weight:700;border:2px solid #ffffff;box-shadow:0 4px 12px rgba(0,0,0,0.28);">Shortest: ${computed.distanceKm} km • ${computed.travelMins} min</div>`,
          iconSize: [155, 26],
          iconAnchor: [77, 13],
        });
        L.marker(midPoint, { icon: distBadge, interactive: false }).addTo(map);

        map.fitBounds(routeLine.getBounds().pad(0.28));
      } else if (organizations.length > 1 && !selectedOrigin) {
        const bounds = L.latLngBounds(
          organizations.map((o) => [o.latitude, o.longitude] as [number, number])
        );
        map.fitBounds(bounds.pad(0.25));
      }

      leafletMapRef.current = map;
      setMapMode("voyager");
      setMapVersion((v) => v + 1);
    };

    (async () => {
      const ok = await initGoogle();
      if (!ok && !cancelled) {
        await initGoogleStyledLeaflet();
      }
    })();

    return () => {
      cancelled = true;
      if (vehicleMarkerRef.current) {
        vehicleMarkerRef.current.remove();
        vehicleMarkerRef.current = null;
      }
      if (leafletMapRef.current) {
        leafletMapRef.current.remove();
        leafletMapRef.current = null;
        vehicleMarkerRef.current = null;
      }
    };
  }, [
    organizations,
    selectedOrigin,
    selectedDestination,
    multiStops,
    routeSummary,
    googleApiKey,
    cartoApiKey,
    satellite,
    onSelectOrg,
    onRouteCoords,
  ]);

  // Smoothly update moving vehicle marker without re-rendering the map
  useEffect(() => {
    const map = leafletMapRef.current;
    if (!map) return;

    if (!liveVehicle) {
      if (vehicleMarkerRef.current) {
        vehicleMarkerRef.current.remove();
        vehicleMarkerRef.current = null;
      }
      return;
    }

    const bg =
      liveVehicle.vehicle === "bike"
        ? "#059669"
        : liveVehicle.vehicle === "auto"
        ? "#d97706"
        : "#2563eb";
    const glyph =
      liveVehicle.vehicle === "bike"
        ? "BIKE"
        : liveVehicle.vehicle === "auto"
        ? "AUTO"
        : "VAN";

    const icon = L.divIcon({
      className: "live-vehicle-marker",
      html: `<div style="position:relative;display:flex;align-items:center;justify-content:center;">
        <div style="position:absolute;width:44px;height:44px;border-radius:9999px;background:${bg};opacity:0.25;"></div>
        <div style="position:relative;background:${bg};color:#ffffff;padding:4px 8px;border-radius:9999px;font-size:10px;font-weight:800;border:2.5px solid #ffffff;box-shadow:0 4px 12px rgba(0,0,0,0.35);white-space:nowrap;">${glyph}</div>
      </div>`,
      iconSize: [44, 44],
      iconAnchor: [22, 22],
    });

    if (vehicleMarkerRef.current) {
      vehicleMarkerRef.current.setLatLng([liveVehicle.lat, liveVehicle.lng]);
      vehicleMarkerRef.current.setIcon(icon);
      if (!map.getBounds().contains([liveVehicle.lat, liveVehicle.lng])) {
        map.panTo([liveVehicle.lat, liveVehicle.lng], { animate: true });
      }
    } else {
      const marker = L.marker([liveVehicle.lat, liveVehicle.lng], {
        icon,
        zIndexOffset: 1000,
      }).addTo(map);
      if (liveVehicle.label) {
        marker.bindTooltip(liveVehicle.label, { direction: "top" });
      }
      vehicleMarkerRef.current = marker;
      map.setView([liveVehicle.lat, liveVehicle.lng], Math.max(map.getZoom(), 14));
    }
  }, [liveVehicle, mapVersion]);

  const gmapsDirectionsUrl =
    selectedOrigin && selectedDestination
      ? `https://www.google.com/maps/dir/?api=1&origin=${selectedOrigin.lat},${selectedOrigin.lng}&destination=${selectedDestination.lat},${selectedDestination.lng}&travelmode=driving`
      : null;

  return (
    <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-2.5">
        <div className="flex items-center gap-3 text-xs font-medium text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-emerald-600 text-[9px] font-bold text-white">
              D
            </span>
            Donor
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-blue-600 text-[9px] font-bold text-white">
              R
            </span>
            Recipient
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-purple-600 text-[9px] font-bold text-white">
              V
            </span>
            Volunteer
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSatellite((s) => !s)}
            className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
          >
            <Layers className="h-3 w-3 text-blue-600" />
            {satellite ? "Street Map" : "Satellite"}
          </button>
          <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700">
            <MapPin className="h-3 w-3" />
            {mapMode === "google" ? "Google Maps" : "India Street Map"}
          </span>
        </div>
      </div>

      <div ref={containerRef} className={`w-full ${heightClass}`} />

      {liveRoute &&
        ((multiStops && multiStops.length >= 2) ||
          (selectedOrigin && selectedDestination)) && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-blue-100 bg-blue-50/70 px-4 py-2.5 text-xs">
          <div className="flex items-center gap-2 font-semibold text-slate-900">
            <Navigation className="h-4 w-4 text-blue-600" />
            <span>
              {multiStops && multiStops.length >= 2
                ? multiStops.map((s) => s.label).join(" → ")
                : `${selectedOrigin?.label} → ${selectedDestination?.label}`}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 font-medium text-slate-700">
            <span className="rounded-md bg-blue-600 px-2 py-0.5 font-bold text-white">
              Shortest: {liveRoute.distanceKm} km
            </span>
            <span>•</span>
            <span>{liveRoute.travelMins} mins</span>
            <span>•</span>
            <span className="rounded-md bg-white px-2 py-0.5 font-bold text-emerald-700 shadow-sm">
              Est. Fuel: ₹{liveRoute.fuelCostInr}
            </span>
            {gmapsDirectionsUrl && (
              <a
                href={gmapsDirectionsUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-md bg-slate-900 px-2.5 py-0.5 font-semibold text-white hover:bg-slate-800"
              >
                Google Maps <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
