"use client";

import { useEffect, useRef, useState } from "react";
import type { Map as LeafletMapType, Marker, LayerGroup } from "leaflet";
import "leaflet/dist/leaflet.css";
import { useDict } from "@/components/dictionary-provider";
import { fmt } from "@/lib/dictionary";
import { shortAgo } from "@/lib/dates";
import { publicStatus, type AreaSummary, type PublicReport, type PublicStatus, type ReportType, type UrgencyLevel } from "@/lib/types";

export type LeafletMapProps = {
  areas: AreaSummary[];
  reports: PublicReport[];
  focusReportId: string | null;
  focusNonce: number;
  radarTileUrl?: string | null;
  radarOn?: boolean;
};

const SVG = {
  leak: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.4 2.4-2.5-.6-.6-2.5 2.5-2.3z"/></svg>',
  drop: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.6c3.3 4.2 6.2 7.7 6.2 11.4a6.2 6.2 0 1 1-12.4 0c0-3.7 2.9-7.2 6.2-11.4z"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>',
  cloud: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.5 19a4.5 4.5 0 0 0 .4-9 6 6 0 0 0-11.6 1.5A3.8 3.8 0 0 0 6.5 19h11z"/></svg>',
  waves: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M2 7c2 0 2-1.5 4-1.5S8 7 10 7s2-1.5 4-1.5S16 7 18 7s2-1.5 4-1.5"/><path d="M2 12c2 0 2-1.5 4-1.5S8 12 10 12s2-1.5 4-1.5S16 12 18 12s2-1.5 4-1.5"/><path d="M2 17c2 0 2-1.5 4-1.5S8 17 10 17s2-1.5 4-1.5S16 17 18 17s2-1.5 4-1.5"/></svg>',
  hazard: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 2.5 20h19L12 3z"/><path d="M12 9v4"/><path d="M12 16.5h.01"/></svg>',
} as const;

const TYPE_SVG: Record<ReportType, string> = {
  leak: SVG.leak,
  missed_water: SVG.drop,
  got_water: SVG.check,
  flood: SVG.waves,
  pothole: SVG.hazard,
};

const STATUS_BADGE: Record<PublicStatus, { bg: string; fg: string; border: string }> = {
  new: { bg: "#eff6ff", fg: "#1e3a8a", border: "rgba(30,58,138,.28)" },
  in_progress: { bg: "#fef3c7", fg: "#854d0e", border: "rgba(161,98,7,.35)" },
  fixed: { bg: "#dcfce7", fg: "#15803d", border: "rgba(21,128,61,.32)" },
};

const URGENCY_STYLE: Record<UrgencyLevel, { bg: string; fg: string; border: string }> = {
  low: { bg: "#f1f5f9", fg: "#475569", border: "#cbd5e1" },
  medium: { bg: "#fef3c7", fg: "#854d0e", border: "rgba(161,98,7,.35)" },
  high: { bg: "#ffedd5", fg: "#9a3412", border: "rgba(154,52,18,.32)" },
  critical: { bg: "#fee2e2", fg: "#dc2626", border: "rgba(220,38,38,.32)" },
};

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function hashString(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export function LeafletMap({ areas, reports, focusReportId, focusNonce, radarTileUrl = null, radarOn = false }: LeafletMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<LeafletMapType | null>(null);
  const layerRef = useRef<LayerGroup | null>(null);
  const radarLayerRef = useRef<import('leaflet').TileLayer | null>(null);
  const reportMarkersRef = useRef<Map<string, Marker>>(new Map());
  const [ready, setReady] = useState(false);
  const { lang, dict, rtl } = useDict();

  // Initialise Leaflet once on the client.
  useEffect(() => {
    let cancelled = false;
    let map: LeafletMapType | null = null;
    const markers = reportMarkersRef.current;
    (async () => {
      const L = await import("leaflet");
      if (cancelled || !containerRef.current) return;
      map = L.map(containerRef.current, {
        center: [24.8607, 67.0011],
        zoom: 11,
        minZoom: 10,
        maxZoom: 17,
        scrollWheelZoom: false,
        zoomControl: true,
      });
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors',
      }).addTo(map);
      layerRef.current = L.layerGroup().addTo(map);
      mapRef.current = map;
      setReady(true);
    })();

    return () => {
      cancelled = true;
      setReady(false);
      radarLayerRef.current = null;
      layerRef.current = null;
      markers.clear();
      mapRef.current = null;
      if (map) {
        map.remove();
        map = null;
      }
    };
  }, []);

  // Draw markers whenever data, language or seasonal toggle changes.
  useEffect(() => {
    if (!ready) return;
    let cancelled = false;

    (async () => {
      const L = await import("leaflet");
      const map = mapRef.current;
      const layer = layerRef.current;
      if (cancelled || !map || !layer) return;
      layer.clearLayers();
      reportMarkersRef.current.clear();

      const makeIcon = (size: number, cls: string, inner: string, zIndexOffset = 0) => {
        const icon = L.divIcon({
          className: "pani-marker",
          html: `<div class="map-pin ${cls}" style="width:${size}px;height:${size}px">${inner}</div>`,
          iconSize: [size, size],
          iconAnchor: [size / 2, size / 2],
          popupAnchor: [0, -Math.round(size / 2) - 2],
        });
        return { icon, zIndexOffset };
      };

      const popupEl = (html: string): HTMLElement => {
        const el = document.createElement("div");
        el.dir = rtl ? "rtl" : "ltr";
        el.style.textAlign = "start";
        el.innerHTML = html;
        return el;
      };

      const openLink = (slug: string) => {
        const href = `/areas/${encodeURIComponent(slug)}`;
        return `<a href="${href}" style="display:flex;align-items:center;justify-content:center;min-height:40px;margin-top:10px;border-radius:6px;background:#0f172a;color:#fff;font-weight:700;font-size:13px;text-decoration:none;padding:0 12px">${escapeHtml(dict.map.popupOpen)}</a>`;
      };

      // Every report gets a pin. Colour = public status, icon = report type.
      const areaBySlug = new Map(areas.map((a) => [a.slug, a]));
      for (const r of reports) {
        const area = areaBySlug.get(r.area_slug);
        const baseLat = r.lat ?? area?.lat ?? 24.8607;
        const baseLng = r.lng ?? area?.lng ?? 67.0011;
        let lat = baseLat;
        let lng = baseLng;
        if (r.lat === null || r.lng === null) {
          // Small deterministic jitter so reports near an area centre do not hide each other.
          const h = hashString(r.id);
          lat = baseLat + (((h % 9) - 4) * 0.0016);
          lng = baseLng + (((Math.floor(h / 9) % 9) - 4) * 0.0016);
        }
        const pub = publicStatus(r.status);
        const badge = STATUS_BADGE[pub];
        const statusLabel = dict.publicStatus[pub];
        const typeText = dict.typeShort[r.type];
        const name = area
          ? lang === "ur"
            ? area.name_ur
            : area.name_en
          : lang === "ur"
            ? r.area_name_ur
            : r.area_name_en;
        const altName = lang === "ur" ? (area?.name_en ?? r.area_name_en) : (area?.name_ur ?? r.area_name_ur);
        const cls = `map-pin--status-${pub.replace("_", "-")}${pub === "in_progress" ? " map-pin--pulse" : ""}`;
        const z = pub === "new" ? 420 : pub === "in_progress" ? 400 : 380;
        const confirmationsLine =
          r.confirmations > 0 ? fmt(dict.map.popupConfirmations, { n: r.confirmations }) : "";
        const urgencyLine = r.ai_urgency
          ? (() => {
              const u = URGENCY_STYLE[r.ai_urgency];
              return `<div style="margin-top:6px;display:inline-flex;align-items:center;gap:4px;border-radius:4px;padding:2px 7px;font-size:11px;font-weight:700;background:${u.bg};color:${u.fg};border:1px solid ${u.border}">${escapeHtml(dict.urgency.label)}: ${escapeHtml(dict.urgency[r.ai_urgency])}</div>`;
            })()
          : "";
        const popup = `
          <div style="min-width:205px">
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
              <span style="display:inline-flex;align-items:center;border-radius:4px;padding:2px 7px;font-size:11px;font-weight:700;background:${badge.bg};color:${badge.fg};border:1px solid ${badge.border}">${escapeHtml(statusLabel)}</span>
              <span style="display:inline-flex;align-items:center;border-radius:4px;padding:2px 7px;font-size:11px;font-weight:700;background:#f1f5f9;color:#0f172a;border:1px solid #cbd5e1">${escapeHtml(typeText)}</span>
              ${r.is_demo ? `<span style="font-size:10px;font-weight:700;border:1px dashed #94a3b8;border-radius:3px;padding:1px 6px;color:#475569">${escapeHtml(dict.common.demo)}</span>` : ""}
            </div>
            <div style="font-size:15px;font-weight:700;color:#020617;margin-top:8px">${escapeHtml(name)}</div>
            <div style="font-size:12px;color:#475569;margin-top:1px">${escapeHtml(altName)}</div>
            ${r.note ? `<div style="font-size:12px;color:#0f172a;margin-top:7px;line-height:1.5">${escapeHtml(r.note.slice(0, 140))}${r.note.length > 140 ? "…" : ""}</div>` : ""}
            ${urgencyLine}
            <div style="font-size:11px;color:#475569;margin-top:6px">${escapeHtml(shortAgo(r.created_at, lang))}${confirmationsLine ? ` · ${escapeHtml(confirmationsLine)}` : ""}</div>
            <div style="font-size:10px;color:#64748b;margin-top:6px">${escapeHtml(dict.common.demoLong)}</div>
            ${openLink(r.area_slug)}
          </div>`;
        const marker = L.marker([lat, lng], makeIcon(34, cls, TYPE_SVG[r.type], z))
          .addTo(layer)
          .bindPopup(popupEl(popup), { maxWidth: 280, minWidth: 210 });
        reportMarkersRef.current.set(r.id, marker);
      }

    })();

    return () => {
      cancelled = true;
    };
  }, [ready, areas, reports, lang, rtl, dict]);

  // Real rain radar overlay (RainViewer, public). Clearly labelled in UI.
  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    (async () => {
      const L = await import("leaflet");
      const map = mapRef.current;
      if (cancelled || !map) return;
      if (radarLayerRef.current) {
        map.removeLayer(radarLayerRef.current);
        radarLayerRef.current = null;
      }
      if (radarOn && radarTileUrl) {
        radarLayerRef.current = L.tileLayer(radarTileUrl, {
          opacity: 0.55,
          zIndex: 300,
          tileSize: 256,
          maxNativeZoom: 7,
          maxZoom: 17,
          minZoom: 0,
          errorTileUrl: 'data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=',
          attribution: '&copy; <a href="https://www.rainviewer.com/api.html" target="_blank" rel="noreferrer">RainViewer</a>',
        }).addTo(map);
      }
    })();
    return () => { cancelled = true; };
  }, [ready, radarTileUrl, radarOn]);

  // Fly to a selected report pin when requested from the side list.
  useEffect(() => {
    if (!ready || !focusReportId) return;
    const map = mapRef.current;
    if (!map) return;
    const marker = reportMarkersRef.current.get(focusReportId);
    if (marker) {
      const ll = marker.getLatLng();
      map.flyTo(ll, Math.max(map.getZoom(), 14), { duration: 0.5 });
      marker.openPopup();
    }
    // focusNonce allows re-selecting the same report.
  }, [focusReportId, focusNonce, ready, areas, reports]);

  return (
    <div className="relative isolate h-full w-full">
      <div
        ref={containerRef}
        className="h-full w-full"
        role="application"
        aria-label={dict.map.mapLabel}
      />
      {!ready ? (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-paper/80">
          <p className="rounded-full border border-line bg-card px-4 py-2 text-sm font-semibold text-muted shadow-sm">
            {dict.map.loadingMap}
          </p>
        </div>
      ) : null}
    </div>
  );
}
