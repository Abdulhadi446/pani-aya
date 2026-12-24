"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  CloudRain,
  Construction,
  Droplet,
  DropletOff,
  ImagePlus,
  Info,
  Loader2,
  LocateFixed,
  MapPin,
  Share2,
  Sparkles,
  Wrench,
  X,
} from "lucide-react";
import { UrgencyBadge } from "@/components/badges";
import { useDict } from "@/components/dictionary-provider";
import { PinMap } from "@/components/map/pin-map";
import type { LatLng } from "@/components/map/pin-leaflet";
import { areaName, nearestArea } from "@/lib/areas";
import { fmt } from "@/lib/dictionary";
import { shortAgo } from "@/lib/dates";
import { buildAreaShareText, whatsappUrl } from "@/lib/share";
import { useDeviceId } from "@/lib/client/device";
import { ALLOWED_IMAGE_TYPES, compressImage } from "@/lib/client/image";
import {
  REPORT_TYPES,
  type AreaSummary,
  type PublicReport,
  type ReportType,
  type TriageSuggestion,
} from "@/lib/types";

type AreaOption = {
  slug: string;
  name_en: string;
  name_ur: string;
  lat: number;
  lng: number;
};

type SubmitResult = {
  duplicate: boolean;
  report: PublicReport;
  area: AreaSummary;
  hadPhoto: boolean;
};

const KARACHI_CENTER: LatLng = { lat: 24.8607, lng: 67.0011 };

const TYPE_DOT: Record<ReportType, string> = {
  leak: "bg-teal",
  missed_water: "bg-amber",
  got_water: "bg-green",
  flood: "bg-flood",
  pothole: "bg-brown",
};

const TYPE_CARD: Record<ReportType, { selected: string; iconBox: string; icon: typeof Droplet }> = {
  leak: {
    selected: "border-teal bg-teal-soft ring-2 ring-teal/25",
    iconBox: "bg-teal text-white",
    icon: Wrench,
  },
  missed_water: {
    selected: "border-amber bg-amber-soft ring-2 ring-amber/30",
    iconBox: "bg-amber text-white",
    icon: DropletOff,
  },
  got_water: {
    selected: "border-green bg-green-soft ring-2 ring-green/25",
    iconBox: "bg-green text-white",
    icon: Droplet,
  },
  flood: {
    selected: "border-flood bg-flood-soft ring-2 ring-flood/25",
    iconBox: "bg-flood text-white",
    icon: CloudRain,
  },
  pothole: {
    selected: "border-brown bg-brown-soft ring-2 ring-brown/25",
    iconBox: "bg-brown text-white",
    icon: Construction,
  },
};

export function ReportForm({
  areas,
  initialAreaSlug = "",
}: {
  areas: AreaOption[];
  initialAreaSlug?: string;
}) {
  const { lang, dict } = useDict();
  const deviceId = useDeviceId();
  const [type, setType] = useState<ReportType>("missed_water");

  // Location
  const [areaSlug, setAreaSlug] = useState(initialAreaSlug);
  const [geoState, setGeoState] = useState<"idle" | "locating" | "ok" | "denied" | "error">("idle");
  const [geoCoords, setGeoCoords] = useState<LatLng | null>(null);
  const [geoAreaSlug, setGeoAreaSlug] = useState<string | null>(null);
  const [geoMessage, setGeoMessage] = useState<{ kind: "found" | "approx"; areaLabel: string; km?: string } | null>(null);
  const [showPin, setShowPin] = useState(false);
  const [pin, setPin] = useState<LatLng | null>(null);

  // Note + photo
  const [note, setNote] = useState("");
  const [photo, setPhoto] = useState<{ blob: Blob; previewUrl: string } | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const triageSeq = useRef(0);

  // Triage
  const [triageState, setTriageState] = useState<"idle" | "checking" | "done">("idle");
  const [suggestion, setSuggestion] = useState<TriageSuggestion | null>(null);
  const [suggestionDismissed, setSuggestionDismissed] = useState(false);

  // Submit
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SubmitResult | null>(null);

  // Revoke preview URL on unmount.
  useEffect(() => {
    return () => {
      if (photo?.previewUrl) URL.revokeObjectURL(photo.previewUrl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectedArea = areas.find((a) => a.slug === areaSlug) ?? null;
  const coords: LatLng | null = pin ?? (areaSlug && areaSlug === geoAreaSlug ? geoCoords : null);
  const pinCenter: LatLng =
    pin ?? geoCoords ?? (selectedArea ? { lat: selectedArea.lat, lng: selectedArea.lng } : KARACHI_CENTER);

  const validSuggestion =
    suggestion?.ok && suggestion.suggested_type !== "unknown" && suggestion.reason !== undefined
      ? (suggestion as TriageSuggestion & { suggested_type: ReportType })
      : null;
  const suggestionPending = Boolean(validSuggestion && !suggestionDismissed);
  const submitDisabled = submitting || triageState === "checking" || suggestionPending;
  const missingPhoto = !photo;

  function pickType(next: ReportType) {
    setType(next);
    if (validSuggestion && !suggestionDismissed) setSuggestionDismissed(true);
  }

  function useMyLocation() {
    setGeoMessage(null);
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGeoState("denied");
      return;
    }
    setGeoState("locating");
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const lat = pos.coords.latitude;
          const lng = pos.coords.longitude;
          const res = await fetch(
            `/api/areas/resolve?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`,
            { cache: "no-store" },
          );
          let json: {
            area: { slug: string; name_en: string; name_ur: string };
            source: string;
            distance_km: number | null;
            lat: number;
            lng: number;
          } | null = null;
          if (res.ok) {
            json = (await res.json()) as typeof json;
          } else {
            const local = nearestArea(lat, lng, areas);
            if (local) {
              json = {
                area: { slug: local.area.slug, name_en: local.area.name_en, name_ur: local.area.name_ur },
                source: "nearest",
                distance_km: Number(local.distanceKm.toFixed(2)),
                lat,
                lng,
              };
            }
          }
          if (!json?.area?.slug) throw new Error("resolve failed");
          const slug = json.area.slug;
          const areaLabel = lang === "ur" ? json.area.name_ur : json.area.name_en;
          setAreaSlug(slug);
          setGeoAreaSlug(slug);
          setGeoCoords({ lat: json.lat, lng: json.lng });
          if (json.source === "nearest" && typeof json.distance_km === "number" && json.distance_km > 0.5) {
            setGeoMessage({ kind: "approx", areaLabel, km: json.distance_km.toFixed(1) });
          } else {
            setGeoMessage({ kind: "found", areaLabel });
          }
          setGeoState("ok");
        } catch {
          setGeoState("error");
          setGeoCoords(null);
        }
      },
      (err) => {
        setGeoCoords(null);
        setGeoAreaSlug(null);
        setGeoState(err.code === 1 ? "denied" : "error");
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 300000 },
    );
  }


  function removePhoto() {
    triageSeq.current += 1;
    if (photo?.previewUrl) URL.revokeObjectURL(photo.previewUrl);
    setPhoto(null);
    setSuggestion(null);
    setSuggestionDismissed(false);
    setTriageState("idle");
    setPhotoError(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  async function onPhotoChange(file: File | null) {
    if (!file) return;
    setPhotoError(null);
    if (!ALLOWED_IMAGE_TYPES.includes(file.type.toLowerCase())) {
      setPhotoError(dict.report.photoBadType);
      return;
    }
    try {
      const compressed = await compressImage(file);
      if (photo?.previewUrl) URL.revokeObjectURL(photo.previewUrl);
      setPhoto({ blob: compressed.blob, previewUrl: compressed.previewUrl });
      setSuggestion(null);
      setSuggestionDismissed(false);
      setTriageState("checking");

      const seq = ++triageSeq.current;
      try {
        const fd = new FormData();
        fd.append("photo", compressed.blob, "photo.jpg");
        const res = await fetch("/api/ai/triage", { method: "POST", body: fd });
        if (!res.ok) throw new Error("triage failed");
        const json = (await res.json()) as { suggestion?: TriageSuggestion };
        if (seq !== triageSeq.current) return;
        const s = json.suggestion;
        if (s && s.ok && s.suggested_type !== "unknown") {
          setSuggestion(s);
        } else {
          setSuggestion(null);
        }
      } catch {
        if (seq === triageSeq.current) setSuggestion(null);
      } finally {
        if (seq === triageSeq.current) setTriageState("done");
      }
    } catch (err) {
      const code = err instanceof Error ? err.message : "";
      setPhotoError(code === "bad_type" ? dict.report.photoBadType : dict.report.photoTooBig);
    }
  }

  function resetForm() {
    if (photo?.previewUrl) URL.revokeObjectURL(photo.previewUrl);
    triageSeq.current += 1;
    setResult(null);
    setType("missed_water");
    setAreaSlug("");
    setGeoState("idle");
    setGeoCoords(null);
    setGeoAreaSlug(null);
    setGeoMessage(null);
    setPin(null);
    setShowPin(false);
    setNote("");
    setPhoto(null);
    setPhotoError(null);
    setTriageState("idle");
    setSuggestion(null);
    setSuggestionDismissed(false);
    setError(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    if (!deviceId) {
      setError(dict.report.errorGeneric);
      return;
    }
    if (!photo) {
      setError(dict.report.photoRequired);
      return;
    }
    if (!areaSlug && !coords) {
      setError(dict.report.areaRequired);
      return;
    }
    if (triageState === "checking" || suggestionPending) return;
    if (validSuggestion && validSuggestion.suggested_type !== type && validSuggestion.confidence >= 0.5) {
      setError(
        fmt(dict.report.photoMismatch, {
          selected: dict.typeShort[type],
          suggested: dict.typeShort[validSuggestion.suggested_type as keyof typeof dict.typeShort] ?? validSuggestion.suggested_type,
        }),
      );
      return;
    }

    const fd = new FormData();
    fd.append("device_id", deviceId);
    fd.append("type", type);
    if (areaSlug) fd.append("area_slug", areaSlug);
    if (coords) {
      fd.append("lat", String(coords.lat));
      fd.append("lng", String(coords.lng));
    }
    if (note.trim()) fd.append("note", note.trim());
    fd.append("photo", photo.blob, "photo.jpg");
    if (validSuggestion) {
      fd.append("ai_label", validSuggestion.suggested_type);
      fd.append("ai_confidence", String(validSuggestion.confidence));
      fd.append("ai_reason", validSuggestion.reason.slice(0, 160));
      if (validSuggestion.urgency) fd.append("ai_urgency", validSuggestion.urgency);
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/reports", { method: "POST", body: fd });
      const json = (await res.json().catch(() => null)) as
        | { duplicate: boolean; report: PublicReport; area: AreaSummary | null; error?: string }
        | null;
      if (!res.ok || !json || !json.report || !json.area) {
        const table = dict.errors as Record<string, string>;
        setError((json?.error && table[json.error]) || dict.report.errorGeneric);
        return;
      }
      setResult({
        duplicate: Boolean(json.duplicate),
        report: json.report,
        area: json.area,
        hadPhoto: Boolean(photo) && !json.report.photo_url,
      });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setError(dict.errors.network);
    } finally {
      setSubmitting(false);
    }
  }

  function shareArea(summary: AreaSummary) {
    const name = lang === "ur" ? summary.name_ur : summary.name_en;
    const url = `${window.location.origin}/areas/${summary.slug}`;
    const text = buildAreaShareText(lang, name, summary.streak, url);
    window.open(whatsappUrl(text), "_blank", "noopener,noreferrer");
  }

  /* ------------------------------ Success view ------------------------------ */
  if (result) {
    const { report, area, duplicate, hadPhoto } = result;
    const areaLabel = areaName(area, lang);
    const photoUploadFailed = hadPhoto && !duplicate && !report.photo_url;
    return (
      <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6 sm:py-10">
        <div
          role="status"
          aria-live="polite"
          className="civic-enter overflow-hidden rounded-xl border border-line-strong bg-card"
        >
          <div className={`h-1.5 w-full ${duplicate ? "bg-flood" : "bg-green"}`} aria-hidden="true" />
          <div className="p-6 sm:p-8">
            <span
              className={`inline-flex h-11 w-11 items-center justify-center rounded-md ${
                duplicate ? "bg-flood-soft text-flood" : "bg-green-soft text-green"
              }`}
            >
              {duplicate ? <Info className="h-6 w-6" aria-hidden="true" /> : <CheckCircle2 className="h-6 w-6" aria-hidden="true" />}
            </span>
            <h1 className="mt-4 text-2xl font-bold tracking-tight text-ink sm:text-3xl">
              {duplicate ? dict.report.duplicateTitle : dict.report.successTitle}
            </h1>
            {duplicate ? (
              <p className="mt-2 text-sm leading-relaxed text-muted">{dict.report.duplicateBody}</p>
            ) : null}

            <div className="mt-5 rounded-lg border border-line bg-paper p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wide text-muted">{dict.report.areaLabel}</p>
                  <p className="text-xl font-extrabold text-ink">{areaLabel}</p>
                  <p className="text-xs text-muted" dir={lang === "ur" ? "ltr" : "rtl"}>
                    {lang === "ur" ? area.name_en : area.name_ur}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-card px-3 py-1 text-xs font-bold text-ink">
                  <span className={`inline-block h-2 w-2 rounded-full ${TYPE_DOT[report.type]}`} />
                  {dict.typeShort[report.type]}
                </span>
              </div>

              <div className="mt-3 border-t border-line/80 pt-3">
                {area.streak > 0 ? (
                  <p className="text-base font-extrabold text-amber-strong">
                    {area.streak === 1
                      ? dict.report.successStreakOne
                      : fmt(dict.report.successStreak, { n: area.streak })}
                  </p>
                ) : report.type === "got_water" ? (
                  <p className="text-sm font-semibold text-green">{dict.report.successGotWater}</p>
                ) : (
                  <p className="text-sm font-semibold text-muted">{dict.report.successNoStreak}</p>
                )}
                <p className="mt-1 text-xs text-muted">
                  {dict.common.basedOnCommunity} · {shortAgo(report.created_at, lang)}
                </p>
              </div>
            </div>

            {photoUploadFailed ? (
              <div className="mt-4 flex items-start gap-2 rounded-2xl border border-amber/30 bg-amber-soft/70 p-3 text-sm text-amber-strong">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <p>{dict.report.photoUploadFailedNote}</p>
              </div>
            ) : null}

            {report.photo_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={report.photo_url}
                alt={dict.area.photoAlt}
                className="mt-4 max-h-64 w-full rounded-2xl border border-line object-cover"
              />
            ) : null}

            {report.ai_urgency ? (
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <UrgencyBadge urgency={report.ai_urgency} />
                <span className="text-xs font-semibold text-muted">
                  {fmt(dict.report.successUrgency, { urgency: dict.urgency[report.ai_urgency] })}
                </span>
              </div>
            ) : null}

            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap">
              <Link
                href={`/areas/${area.slug}`}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-md bg-navy px-5 text-sm font-bold text-white transition-colors hover:bg-teal"
              >
                {dict.report.openArea}
                <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
              </Link>
              <button
                type="button"
                onClick={() => shareArea(area)}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-md border border-green/40 bg-green-soft px-5 text-sm font-bold text-green transition-colors hover:border-green"
              >
                <Share2 className="h-4 w-4" aria-hidden="true" />
                {dict.report.shareWhatsApp}
              </button>
              <button
                type="button"
                onClick={resetForm}
                className="inline-flex min-h-12 items-center justify-center rounded-md border border-line-strong bg-card px-5 text-sm font-bold text-ink transition-colors hover:border-navy hover:bg-navy-soft"
              >
                {dict.report.reportAnother}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* -------------------------------- Form view ------------------------------- */
  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6 sm:py-10">
      <div className="mb-6 border-b border-line pb-5">
        <h1 className="text-3xl font-bold tracking-tight text-ink sm:text-4xl">{dict.report.title}</h1>
        <p className="mt-2 text-sm text-muted sm:text-base">{dict.report.subtitle}</p>
      </div>

      <form onSubmit={onSubmit} noValidate className="space-y-5">
        {/* Type */}
        <fieldset className="rounded-xl border border-line-strong bg-card p-4 sm:p-6">
          <legend className="sr-only">{dict.report.typeLegend}</legend>
          <p className="flex items-center gap-2 text-base font-bold text-ink">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-sm bg-navy text-xs font-bold tabular-nums text-white">01</span>
            {dict.report.typeHeading}
          </p>
          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {REPORT_TYPES.map((t) => {
              const meta = TYPE_CARD[t];
              const Icon = meta.icon;
              const active = type === t;
              return (
                <button
                  key={t}
                  type="button"
                  aria-pressed={active}
                  onClick={() => pickType(t)}
                  className={`relative flex min-h-[88px] flex-col items-start gap-2 rounded-lg border p-3.5 text-start transition-colors sm:flex-row sm:items-center sm:gap-3 ${
                    active ? meta.selected : "border-line-strong bg-paper hover:border-navy hover:bg-card"
                  }`}
                >
                  <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-md ${meta.iconBox}`}>
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-bold leading-snug text-ink sm:text-base">
                      {dict.types[t]}
                    </span>
                    <span className="mt-0.5 block text-xs leading-snug text-muted">{dict.typeHints[t]}</span>
                  </span>
                  {active ? (
                    <span className="absolute end-2.5 top-2.5 flex h-5 w-5 items-center justify-center rounded-sm bg-navy text-white">
                      <Check className="h-3 w-3" aria-hidden="true" />
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
          <p className="mt-3 text-xs text-muted">{dict.common.demoLong}</p>
        </fieldset>

        {/* Location */}
        <fieldset className="rounded-xl border border-line-strong bg-card p-4 sm:p-6">
          <legend className="sr-only">{dict.report.locationHeading}</legend>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="flex items-center gap-2 text-base font-bold text-ink">
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-sm bg-navy text-xs font-bold tabular-nums text-white">02</span>
              {dict.report.locationHeading}
            </p>
            <button
              type="button"
              onClick={useMyLocation}
              disabled={geoState === "locating"}
              className="inline-flex min-h-11 items-center gap-2 rounded-md border border-teal/40 bg-teal-soft px-4 text-sm font-bold text-teal transition-colors hover:border-teal disabled:opacity-60"
            >
              {geoState === "locating" ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <LocateFixed className="h-4 w-4" aria-hidden="true" />
              )}
              {geoState === "locating" ? dict.report.locating : dict.report.useLocation}
            </button>
          </div>

          <div className="mt-3" role="status" aria-live="polite">
            {geoState === "ok" && geoMessage ? (
              <p className="flex items-start gap-2 rounded-xl border border-green/25 bg-green-soft/70 px-3 py-2 text-sm font-semibold text-green">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                {geoMessage.kind === "approx"
                  ? fmt(dict.report.locationApprox, { area: geoMessage.areaLabel, km: geoMessage.km ?? "" })
                  : fmt(dict.report.locationFound, { area: geoMessage.areaLabel })}
              </p>
            ) : geoState === "denied" ? (
              <p className="flex items-start gap-2 rounded-xl border border-amber/30 bg-amber-soft/70 px-3 py-2 text-sm font-medium text-amber-strong">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                {dict.report.locationDenied}
              </p>
            ) : geoState === "error" ? (
              <p className="flex items-start gap-2 rounded-xl border border-amber/30 bg-amber-soft/70 px-3 py-2 text-sm font-medium text-amber-strong">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                {dict.report.locationError}
              </p>
            ) : null}
          </div>

          <div className="mt-4">
            {selectedArea ? (
              <p className="inline-flex items-center gap-1.5 rounded-full bg-teal-soft px-3 py-1.5 text-sm font-bold text-teal">
                <MapPin className="h-4 w-4" aria-hidden="true" />
                {dict.report.selectedArea}: {areaName(selectedArea, lang)}
              </p>
            ) : (
              <p className="text-sm text-muted">
                {dict.report.useLocationHint ?? "Use your location so we can pin the report accurately."}
              </p>
            )}
          </div>

          <div className="mt-4 border-t border-line/80 pt-3">
            <button
              type="button"
              onClick={() => setShowPin((v) => !v)}
              aria-expanded={showPin}
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line bg-paper/60 px-4 text-sm font-bold text-ink transition hover:border-teal hover:text-teal"
            >
              <MapPin className="h-4 w-4 text-teal" aria-hidden="true" />
              {showPin ? dict.report.pinToggleHide : dict.report.pinToggleShow}
            </button>

            {showPin ? (
              <div className="mt-3 space-y-2">
                <p className="text-xs text-muted">{dict.report.pinHint}</p>
                <PinMap
                  center={pinCenter}
                  value={pin}
                  onChange={(lat, lng) => setPin({ lat, lng })}
                />
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  {pin ? (
                    <>
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-soft px-3 py-1 font-bold text-amber-strong">
                        <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                        {fmt(dict.report.pinSet, {
                          lat: pin.lat.toFixed(4),
                          lng: pin.lng.toFixed(4),
                        })}
                      </span>
                      <button
                        type="button"
                        onClick={() => setPin(null)}
                        className="inline-flex min-h-9 items-center gap-1 rounded-full border border-line px-3 font-bold text-ink hover:border-danger hover:text-danger"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                        {dict.report.pinClear}
                      </button>
                    </>
                  ) : (
                    <span className="text-muted">{dict.report.pinHint}</span>
                  )}
                </div>
              </div>
            ) : null}
          </div>
        </fieldset>

        {/* Photo + optional note */}
        <section className="space-y-5 rounded-xl border border-line-strong bg-card p-4 sm:p-6">
          <div>
            <p className="flex items-center gap-2 text-base font-bold text-ink">
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-sm bg-navy text-xs font-bold tabular-nums text-white">03</span>
              {dict.report.photoLabel}
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-muted">{dict.report.photoHelp}</p>

            <input
              ref={fileInputRef}
              id="report-photo"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              onChange={(e) => {
                const f = e.target.files?.[0] ?? null;
                e.target.value = "";
                void onPhotoChange(f);
              }}
            />

            {!photo ? (
              <label
                htmlFor="report-photo"
                className="mt-3 inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-md border border-dashed border-teal/50 bg-teal-soft px-4 text-sm font-bold text-teal transition-colors hover:border-teal"
              >
                <ImagePlus className="h-4 w-4" aria-hidden="true" />
                {dict.report.photoChoose}
              </label>
            ) : (
              <div className="mt-3 overflow-hidden rounded-lg border border-line-strong bg-paper">
                <div className="flex flex-col gap-3 p-3 sm:flex-row sm:items-start">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={photo.previewUrl}
                    alt={dict.area.photoAlt}
                    className="h-36 w-full rounded-md object-cover sm:w-48"
                  />
                  <div className="min-w-0 flex-1 space-y-2">
                    {triageState === "checking" ? (
                      <p className="inline-flex items-center gap-2 rounded-md border border-teal/25 bg-teal-soft px-3 py-1.5 text-xs font-bold text-teal" role="status">
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                        {dict.report.triageChecking}
                      </p>
                    ) : null}

                    {validSuggestion && !suggestionDismissed && triageState !== "checking" ? (
                      <div className="rounded-lg border border-teal/30 bg-teal-soft/65 p-3" role="status" aria-live="polite">
                        <p className="flex items-start gap-2 text-sm font-bold text-teal">
                          <Sparkles className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                          <span>
                            {fmt(dict.report.triageSuggestion, {
                              type: dict.typeShort[validSuggestion.suggested_type],
                              confidence: Math.round(validSuggestion.confidence * 100),
                            })}
                          </span>
                        </p>
                        {validSuggestion.reason ? (
                          <p className="mt-1 ps-6 text-xs leading-relaxed text-ink/80">{validSuggestion.reason}</p>
                        ) : null}
                        {validSuggestion.urgency ? (
                          <div className="mt-2 flex flex-wrap items-center gap-2 ps-6">
                            <UrgencyBadge urgency={validSuggestion.urgency} />
                            <span className="text-[11px] font-bold text-muted">
                              {fmt(dict.report.triageUrgency, { urgency: dict.urgency[validSuggestion.urgency] })}
                            </span>
                          </div>
                        ) : null}
                        <p className="mt-2 ps-6 text-[11px] leading-relaxed text-muted">{dict.report.triageDisclaimer}</p>
                        <div className="mt-2.5 flex flex-wrap gap-2 ps-6">
                          <button
                            type="button"
                            onClick={() => {
                              setType(validSuggestion.suggested_type);
                              setSuggestionDismissed(true);
                            }}
                            className="inline-flex min-h-10 items-center gap-1.5 rounded-md bg-teal px-3.5 text-xs font-bold text-white transition-colors hover:bg-teal-dark"
                          >
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            {dict.report.triageUse}
                          </button>
                          <button
                            type="button"
                            onClick={() => setSuggestionDismissed(true)}
                            className="inline-flex min-h-10 items-center rounded-md border border-line-strong bg-card px-3.5 text-xs font-bold text-ink transition-colors hover:border-navy"
                          >
                            {dict.report.triageDismiss}
                          </button>
                        </div>
                      </div>
                    ) : null}

                    <button
                      type="button"
                      onClick={removePhoto}
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-md border border-line-strong bg-card px-3.5 text-xs font-bold text-ink transition-colors hover:border-danger hover:text-danger"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                      {dict.report.photoRemove}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {photoError ? (
              <p className="mt-2 flex items-start gap-1.5 text-sm font-medium text-danger" role="alert">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                {photoError}
              </p>
            ) : null}
            <p className={`mt-3 text-xs ${missingPhoto ? "font-bold text-amber-strong" : "text-muted"}`}>
              {missingPhoto ? dict.report.photoRequired : dict.report.noPhotoHint}
            </p>
          </div>

          <div className="border-t border-line pt-4">
            <label htmlFor="report-note" className="block text-sm font-bold text-ink">
              {dict.report.noteLabel}
            </label>
            <textarea
              id="report-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={280}
              rows={3}
              placeholder={dict.report.notePlaceholder}
              className="field mt-1.5 resize-y"
            />
            <div className="mt-1.5 flex items-start justify-between gap-3 text-xs text-muted">
              <p className="flex items-start gap-1.5">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {dict.report.notePrivacy}
              </p>
              <span className="shrink-0 font-bold tabular-nums" dir="ltr">
                {fmt(dict.report.noteCounter, { n: note.length })}
              </span>
            </div>
          </div>
        </section>

        {error ? (
          <div role="alert" className="flex items-start gap-2 rounded-lg border border-danger/35 bg-danger-soft p-3.5 text-sm font-bold text-danger">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <p>{error}</p>
          </div>
        ) : null}

        <button
          type="submit"
          disabled={submitDisabled}
          className="inline-flex min-h-13 w-full items-center justify-center gap-2 rounded-md bg-teal px-6 py-3.5 text-base font-bold text-white transition-colors hover:bg-teal-dark disabled:cursor-not-allowed disabled:opacity-55"
        >
          {submitting ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
              {dict.report.submitting}
            </>
          ) : (
            <>
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
              {dict.report.submit}
            </>
          )}
        </button>

        <p className="text-center text-xs leading-relaxed text-muted">{dict.footer.disclaimer}</p>
      </form>
    </div>
  );
}
