"use client";

import { useEffect, useRef, useState } from "react";
import type { Map as LeafletMapType, Marker } from "leaflet";
import "leaflet/dist/leaflet.css";

export type LatLng = { lat: number; lng: number };

/** Small Leaflet map for dropping an optional report pin (client only). */
export function PinLeaflet({
  center,
  value,
  onChange,
}: {
  center: LatLng;
  value: LatLng | null;
  onChange: (lat: number, lng: number) => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<LeafletMapType | null>(null);
  const markerRef = useRef<Marker | null>(null);
  const onChangeRef = useRef(onChange);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    let cancelled = false;
    let map: LeafletMapType | null = null;
    (async () => {
      const L = await import("leaflet");
      if (cancelled || !containerRef.current) return;
      map = L.map(containerRef.current, {
        center: [center.lat, center.lng],
        zoom: 13,
        minZoom: 10,
        maxZoom: 17,
        scrollWheelZoom: false,
      });
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors',
      }).addTo(map);
      map.on("click", (e) => {
        const lat = Number(e.latlng.lat.toFixed(4));
        const lng = Number(e.latlng.lng.toFixed(4));
        onChangeRef.current(lat, lng);
      });
      mapRef.current = map;
      setReady(true);
    })();

    return () => {
      cancelled = true;
      setReady(false);
      markerRef.current = null;
      mapRef.current = null;
      if (map) {
        map.remove();
        map = null;
      }
    };
    // Initialise once with the initial center; later center changes are handled below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep the pin marker in sync with the selected value.
  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    (async () => {
      const L = await import("leaflet");
      const map = mapRef.current;
      if (cancelled || !map) return;
      if (markerRef.current) {
        markerRef.current.remove();
        markerRef.current = null;
      }
      if (!value) return;
      const icon = L.divIcon({
        className: "pani-marker",
        html: `<div class="map-pin map-pin--missed" style="width:34px;height:34px"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.6c3.3 4.2 6.2 7.7 6.2 11.4a6.2 6.2 0 1 1-12.4 0c0-3.7 2.9-7.2 6.2-11.4z"/></svg></div>`,
        iconSize: [34, 34],
        iconAnchor: [17, 17],
      });
      markerRef.current = L.marker([value.lat, value.lng], { icon, draggable: false }).addTo(map);
      map.panTo([value.lat, value.lng], { animate: true });
    })();
    return () => {
      cancelled = true;
    };
  }, [ready, value]);

  // If no pin is placed, follow the chosen area / geolocation center.
  useEffect(() => {
    if (!ready || value) return;
    const map = mapRef.current;
    if (!map) return;
    map.setView([center.lat, center.lng], 13, { animate: true });
  }, [ready, value, center.lat, center.lng]);

  return <div ref={containerRef} className="h-60 w-full sm:h-64" />;
}
