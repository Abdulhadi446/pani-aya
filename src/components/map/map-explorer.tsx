"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowRight, CloudRain, Filter, MapPin } from "lucide-react";
import {
  DemoBadge,
  PublicStatusBadge,
  TypeBadge,
  UrgencyBadge,
} from "@/components/badges";
import { useDict } from "@/components/dictionary-provider";
import { fmt } from "@/lib/dictionary";
import { shortAgo } from "@/lib/dates";
import {
  REPORT_TYPES,
  publicStatus,
  type AreaSummary,
  type PublicReport,
  type PublicStatus,
  type ReportType,
} from "@/lib/types";

function MapLoading() {
  const { dict } = useDict();
  return (
    <div className="flex h-full w-full items-center justify-center bg-paper/70" aria-busy="true">
      <p className="rounded-full border border-line bg-card px-4 py-2 text-sm font-semibold text-muted shadow-sm">
        {dict.map.loadingMap}
      </p>
    </div>
  );
}

const DynamicLeafletMap = dynamic(
  () => import("@/components/map/leaflet-map").then((m) => m.LeafletMap),
  { ssr: false, loading: () => <MapLoading /> },
);

type AreasPayload = { today: string; areas: AreaSummary[]; reports: PublicReport[] };

type StatusFilter = "all" | PublicStatus;

const STATUS_FILTERS: Array<{ key: StatusFilter; labelKey: "all" | "new" | "inProgress" | "fixed" }> = [
  { key: "all", labelKey: "all" },
  { key: "new", labelKey: "new" },
  { key: "in_progress", labelKey: "inProgress" },
  { key: "fixed", labelKey: "fixed" },
];

export function MapExplorer({
  initialAreas,
  initialReports,
}: {
  initialAreas: AreaSummary[];
  initialReports: PublicReport[];
}) {
  const { dict, lang } = useDict();
  const [areas, setAreas] = useState<AreaSummary[]>(initialAreas);
  const [reports, setReports] = useState<PublicReport[]>(initialReports);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [typeFilter, setTypeFilter] = useState<"all" | ReportType>("all");
  const [focusReportId, setFocusReportId] = useState<string | null>(null);
  const [focusNonce, setFocusNonce] = useState(0);
  const [radarOn, setRadarOn] = useState(false);
  const [radarTileUrl, setRadarTileUrl] = useState<string | null>(null);
  const [radarTime, setRadarTime] = useState<number | null>(null);
  const mapCardRef = useRef<HTMLDivElement | null>(null);

  // Real rain radar frames (RainViewer public API). Optional overlay with provenance.
  useEffect(() => {
    let stopped = false;
    const load = async () => {
      try {
        const res = await fetch("https://api.rainviewer.com/public/weather-maps.json", { cache: "no-store" });
        if (!res.ok) return;
        const json = (await res.json()) as { host?: string; radar?: { past?: Array<{ time: number; path: string }> } };
        const frames = json.radar?.past ?? [];
        const last = frames[frames.length - 1];
        if (!stopped && json.host && last?.path) {
          setRadarTileUrl(`${json.host}${last.path}/256/{z}/{x}/{y}/2/1_1.png`);
          setRadarTime(last.time);
        }
      } catch {
        // keep overlay unavailable
      }
    };
    void load();
    const id = window.setInterval(load, 300000);
    return () => { stopped = true; window.clearInterval(id); };
  }, []);

  // Soft auto-refresh so admin updates appear without a full reload.
  useEffect(() => {
    let stopped = false;
    const tick = async () => {
      if (document.hidden) return;
      try {
        const res = await fetch("/api/areas", { cache: "no-store" });
        if (!res.ok) return;
        const json = (await res.json()) as AreasPayload;
        if (!stopped && Array.isArray(json.areas) && Array.isArray(json.reports)) {
          setAreas(json.areas);
          setReports(json.reports);
        }
      } catch {
        // silent — keep last good data
      }
    };
    const id = window.setInterval(tick, 20000);
    return () => {
      stopped = true;
      window.clearInterval(id);
    };
  }, []);

  const visible = useMemo(() => {
    return reports
      .filter((r) => (statusFilter === "all" ? true : publicStatus(r.status) === statusFilter))
      .filter((r) => (typeFilter === "all" ? true : r.type === typeFilter))
      .sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
  }, [reports, statusFilter, typeFilter]);

  function countForStatus(key: StatusFilter): number {
    if (key === "all") return reports.length;
    return reports.filter((r) => publicStatus(r.status) === key).length;
  }

  function focusReport(id: string) {
    setFocusReportId(id);
    setFocusNonce((n) => n + 1);
    if (window.matchMedia("(max-width: 1023px)").matches) {
      mapCardRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  return (
    <section className="mx-auto max-w-6xl px-4 py-7 sm:px-6 sm:py-9">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-line pb-5">
        <div className="max-w-2xl">
          <h1 className="text-3xl font-bold tracking-tight text-ink sm:text-4xl">{dict.map.title}</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted sm:text-base">{dict.map.subtitle}</p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-sm border border-dashed border-amber/50 bg-amber-soft/70 px-3 py-1 text-xs font-bold text-amber-strong">
          {dict.common.demoLong}
        </span>
      </div>

      <div className="mt-6 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_390px]">
        <div className="min-w-0">
          <div
            id="map-card"
            ref={mapCardRef}
            className="scroll-mt-24 overflow-hidden rounded-xl border border-line-strong bg-card"
          >
            {/* Controls */}
            <div className="space-y-3 border-b border-line bg-card p-3 sm:p-4">
              <div
                role="group"
                aria-label={dict.map.statusFilterLabel}
                className="-mx-1 flex items-center gap-2 overflow-x-auto px-1 pb-1"
              >
                {STATUS_FILTERS.map((f) => {
                  const active = statusFilter === f.key;
                  const count = countForStatus(f.key);
                  return (
                    <button
                      key={f.key}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setStatusFilter(f.key)}
                      className={`inline-flex min-h-11 shrink-0 items-center gap-2 rounded-md border px-3.5 text-sm font-bold transition-colors ${
                        active
                          ? "border-navy bg-navy text-white"
                          : "border-line-strong bg-paper text-ink hover:border-navy hover:bg-navy-soft"
                      }`}
                    >
                      {dict.map.statusFilters[f.labelKey]}
                      <span
                        className={`rounded-sm px-1.5 py-0.5 text-[11px] font-bold tabular-nums ${
                          active ? "bg-white/20 text-white" : "bg-card text-navy"
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex min-h-11 items-center gap-2 rounded-md border border-line-strong bg-paper px-3 text-sm font-bold text-ink">
                  <Filter className="h-4 w-4 text-teal" aria-hidden="true" />
                  <span className="sr-only">{dict.map.typeFilterLabel}</span>
                  <select
                    value={typeFilter}
                    onChange={(e) => setTypeFilter(e.target.value as "all" | ReportType)}
                    aria-label={dict.map.typeFilterLabel}
                    className="min-h-9 bg-transparent text-sm font-bold text-ink outline-none"
                  >
                    <option value="all">{dict.map.typeAll}</option>
                    {REPORT_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {dict.typeShort[t]}
                      </option>
                    ))}
                  </select>
                </label>


                <label className="inline-flex min-h-11 cursor-pointer items-center gap-2.5 rounded-md border border-line-strong bg-paper px-3 text-sm font-bold text-ink">
                  <input
                    type="checkbox"
                    checked={radarOn}
                    onChange={(e) => setRadarOn(e.target.checked)}
                    disabled={!radarTileUrl}
                    className="h-4 w-4 accent-[var(--flood)]"
                  />
                  <CloudRain className="h-4 w-4 text-flood" aria-hidden="true" />
                  {dict.map.radarToggle}
                </label>

                <span className="ms-auto inline-flex items-center gap-1.5 text-xs font-medium text-muted">
                  <span className="relative flex h-2 w-2" aria-hidden="true">
                    <span className="absolute inline-flex h-full w-full rounded-full bg-green opacity-60" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-green" />
                  </span>
                  {dict.area.autoRefresh}
                </span>
              </div>
            </div>

            {/* Map */}
            <div className="relative h-[430px] w-full sm:h-[520px] lg:h-[610px]">
              <DynamicLeafletMap
                areas={areas}
                reports={visible}
                focusReportId={focusReportId}
                focusNonce={focusNonce}
                radarTileUrl={radarTileUrl}
                radarOn={radarOn}
              />
            </div>

            {/* Legend */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line bg-paper/50 px-3 py-3 text-xs text-ink/80 sm:px-4">
              <span className="font-bold text-ink">{dict.map.legend}:</span>
              <LegendSwatch className="bg-teal" label={dict.map.legendNew} />
              <LegendSwatch className="bg-amber-strong" label={dict.map.legendInProgress} />
              <LegendSwatch className="bg-green" label={dict.map.legendFixed} />
              <span className="inline-flex items-center gap-1.5 text-muted">{dict.map.legendTypes}</span>

            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-muted">
            <span>{dict.map.mapHint}</span>
            <span>{dict.map.heatHint}</span>
          </div>

          {radarOn && radarTileUrl ? (
            <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-flood/35 bg-flood-soft/55 p-3 text-xs leading-relaxed text-flood">
              <CloudRain className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <p>
                {dict.map.radarNote}
                {radarTime ? ` ${fmt(dict.map.radarUpdated, { time: new Date(radarTime * 1000).toLocaleTimeString() })}` : ""}
              </p>
            </div>
          ) : null}


        </div>

        {/* Report list */}
        <aside className="min-w-0 space-y-4">
          <div className="overflow-hidden rounded-xl border border-line-strong bg-card">
            <div className="border-b border-line bg-navy-soft/60 px-4 py-3.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-lg font-bold tracking-tight text-ink">{dict.map.reportsHeading}</h2>
                <span className="rounded-sm bg-navy px-2 py-0.5 text-xs font-bold tabular-nums text-white">
                  {visible.length}
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-muted">{dict.map.reportsSubheading}</p>
            </div>

            {visible.length === 0 ? (
              <p className="px-4 py-6 text-sm text-muted">{dict.map.noReportsFiltered}</p>
            ) : (
              <ul className="divide-y divide-line/80 lg:max-h-[680px] lg:overflow-y-auto">
                {visible.map((r) => {
                  const name = lang === "ur" ? r.area_name_ur : r.area_name_en;
                  const altName = lang === "ur" ? r.area_name_en : r.area_name_ur;
                  return (
                    <li key={r.id} className="px-4 py-3.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <TypeBadge type={r.type} />
                        <PublicStatusBadge status={r.status} />
                        {r.is_demo ? <DemoBadge /> : null}
                      </div>

                      {r.photo_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={r.photo_url}
                          alt={dict.area.photoAlt}
                          loading="lazy"
                          className="mt-2.5 h-32 w-full rounded-xl border border-line object-cover"
                        />
                      ) : null}

                      {r.note ? (
                        <p className="mt-2.5 break-words text-sm leading-relaxed text-ink" dir="auto">
                          {r.note}
                        </p>
                      ) : null}

                      {r.ai_urgency ? (
                        <div className="mt-2">
                          <UrgencyBadge urgency={r.ai_urgency} />
                        </div>
                      ) : null}

                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] text-muted">
                        <Link
                          href={`/areas/${r.area_slug}`}
                          className="inline-flex min-w-0 items-baseline gap-1.5 font-bold text-ink underline-offset-4 hover:text-teal hover:underline"
                        >
                          <span className="truncate">{name}</span>
                          <span className="font-normal text-muted" dir={lang === "ur" ? "ltr" : "rtl"}>
                            {altName}
                          </span>
                        </Link>
                        <span>{shortAgo(r.created_at, lang)}</span>
                      </div>

                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => focusReport(r.id)}
                          className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-line-strong bg-paper px-3 text-xs font-bold text-navy transition-colors hover:border-navy hover:bg-navy-soft"
                        >
                          <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                          {dict.nav.map}
                        </button>
                        <Link
                          href={`/areas/${r.area_slug}`}
                          className="inline-flex min-h-9 items-center gap-1 text-xs font-bold text-teal hover:underline"
                        >
                          {dict.common.openArea}
                          <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden="true" />
                        </Link>
                      </div>

                      {r.confirmations > 0 ? (
                        <p className="mt-2 text-[11px] font-semibold text-muted">
                          {fmt(dict.map.popupConfirmations, { n: r.confirmations })}
                        </p>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <p className="px-1 text-[11px] leading-relaxed text-muted">{dict.footer.disclaimer}</p>
          <p className="px-1 text-[11px] leading-relaxed text-muted">{dict.footer.official}</p>
        </aside>
      </div>
    </section>
  );
}

function LegendSwatch({ className, label }: { className: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={`inline-block h-3 w-3 rounded-full ${className}`} aria-hidden="true" />
      {label}
    </span>
  );
}
