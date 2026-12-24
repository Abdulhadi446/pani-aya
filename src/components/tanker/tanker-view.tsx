"use client";

import { useEffect, useState, type FormEvent } from "react";
import { AlertCircle, CheckCircle2, Clock, Info, Loader2, LocateFixed, MapPin, Truck, Users, XCircle } from "lucide-react";
import { DemoBadge } from "@/components/badges";
import { useDict } from "@/components/dictionary-provider";
import { useDeviceId } from "@/lib/client/device";
import { fmt } from "@/lib/dictionary";
import { nearestArea } from "@/lib/areas";
import type { PublicTankerRequest, TankerQueuePayload, TankerStatus } from "@/lib/types";

type TankerArea = { slug: string; name_en: string; name_ur: string; lat: number; lng: number };

const STATUS_STYLE: Record<TankerStatus, { icon: string; pill: string; Icon: typeof Clock }> = {
  queued: { icon: "bg-teal-soft text-teal", pill: "border-teal/25 bg-teal-soft text-teal", Icon: Clock },
  dispatched: { icon: "bg-amber-soft text-amber-strong", pill: "border-amber/30 bg-amber-soft text-amber-strong", Icon: Truck },
  completed: { icon: "bg-green-soft text-green", pill: "border-green/25 bg-green-soft text-green", Icon: CheckCircle2 },
  cancelled: { icon: "bg-paper text-muted", pill: "border-line bg-paper text-muted", Icon: XCircle },
};

type QueueResponse = Partial<TankerQueuePayload> & { error?: string; ok?: boolean; already_active?: boolean };

function isQueuePayload(json: QueueResponse | null): json is TankerQueuePayload {
  return Boolean(json && Array.isArray(json.queue) && json.counts);
}

export function TankerView({ areas, initialQueue }: { areas: TankerArea[]; initialQueue: TankerQueuePayload }) {
  const { dict, lang } = useDict();
  const deviceId = useDeviceId();
  const [queue, setQueue] = useState<TankerQueuePayload>(initialQueue);
  const [areaSlug, setAreaSlug] = useState("");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [formRequested, setFormRequested] = useState(false);
  const [locating, setLocating] = useState(false);
  const [locatedLabel, setLocatedLabel] = useState<string | null>(null);

  async function detectLocation() {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setError(dict.report.locationDenied);
      return;
    }
    setLocating(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const lat = pos.coords.latitude;
          const lng = pos.coords.longitude;
          const res = await fetch(`/api/areas/resolve?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`, { cache: "no-store" });
          const json = (await res.json().catch(() => null)) as { area?: { slug: string; name_en: string; name_ur: string } } | null;
          let found = json?.area?.slug ? json.area : null;
          if (!found) {
            const local = nearestArea(lat, lng, areas);
            if (local) found = { slug: local.area.slug, name_en: local.area.name_en, name_ur: local.area.name_ur };
          }
          if (found) {
            setAreaSlug(found.slug);
            setLocatedLabel(lang === "ur" ? found.name_ur : found.name_en);
          } else {
            setError(dict.report.locationError);
          }
        } catch {
          setError(dict.report.locationError);
        } finally {
          setLocating(false);
        }
      },
      () => {
        setLocating(false);
        setError(dict.report.locationDenied);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 300000 },
    );
  }

  useEffect(() => {
    if (!deviceId) return;
    let stopped = false;
    async function pull() {
      try {
        const res = await fetch(`/api/tankers?device_id=${encodeURIComponent(deviceId)}`, { cache: "no-store" });
        if (!res.ok) return;
        const json = (await res.json()) as TankerQueuePayload;
        if (!stopped && Array.isArray(json.queue)) setQueue(json);
      } catch {
        // keep last good queue
      }
    }
    void pull();
    const timer = window.setInterval(pull, 15000);
    return () => {
      stopped = true;
      window.clearInterval(timer);
    };
  }, [deviceId]);

  const mine = queue.mine;
  const activeMine = mine && (mine.status === "queued" || mine.status === "dispatched") ? mine : null;
  const finishedMine = mine && !activeMine ? mine : null;
  const showForm = !activeMine && (!finishedMine || formRequested);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    if (!deviceId) {
      setError(dict.errors.invalid_device);
      return;
    }
    if (!areaSlug) {
      setError(dict.tanker.areaRequired);
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/tankers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          device_id: deviceId,
          area_slug: areaSlug,
          note: note.trim() ? note.trim() : undefined,
        }),
      });
      const json = (await res.json().catch(() => null)) as QueueResponse | null;
      if (!res.ok || !isQueuePayload(json)) {
        const table = dict.errors as Record<string, string>;
        setError((json?.error && table[json.error]) || dict.tanker.submitFailed);
        return;
      }
      setQueue(json);
      setAreaSlug("");
      setNote("");
      setFormRequested(false);
    } catch {
      setError(dict.errors.network);
    } finally {
      setSubmitting(false);
    }
  }

  async function cancelRequest(request: PublicTankerRequest) {
    if (!deviceId || cancelling) return;
    setCancelling(true);
    setCancelError(null);
    try {
      const res = await fetch(`/api/tankers/${request.id}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ device_id: deviceId }),
      });
      const json = (await res.json().catch(() => null)) as QueueResponse | null;
      if (!res.ok || !isQueuePayload(json)) {
        const table = dict.errors as Record<string, string>;
        setCancelError((json?.error && table[json.error]) || dict.tanker.cancelFailed);
        return;
      }
      setQueue(json);
      setFormRequested(false);
    } catch {
      setCancelError(dict.errors.network);
    } finally {
      setCancelling(false);
    }
  }

  const activeList = queue.queue.filter((r) => r.status === "queued" || r.status === "dispatched");
  const historyList = queue.queue.filter((r) => r.status === "completed" || r.status === "cancelled");

  function areaLabel(a: { name_en: string; name_ur: string }) {
    return lang === "ur" ? a.name_ur : a.name_en;
  }

  function altLabel(a: { name_en: string; name_ur: string }) {
    return lang === "ur" ? a.name_en : a.name_ur;
  }

  const mineArea = mine
    ? {
        name_en: mine.area_name_en,
        name_ur: mine.area_name_ur,
      }
    : null;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      <div className="border-b border-line pb-5">
        <div className="max-w-2xl">
          <h1 className="text-3xl font-bold tracking-tight text-ink sm:text-4xl">{dict.tanker.title}</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted sm:text-base">{dict.tanker.subtitle}</p>
        </div>
      </div>

      <div className="mt-7 grid gap-6 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
        {/* Request / status column */}
        <div className="space-y-5">
          {activeMine && mine && mineArea ? (
            <section className="overflow-hidden rounded-xl border border-navy bg-card">
              <div className="flex items-center justify-between bg-navy px-5 py-3 text-white">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider">
                  <Truck className="h-3.5 w-3.5 text-amber-soft" aria-hidden="true" />
                  {dict.tanker.yourRequestHeading}
                </span>
              </div>
              <div className="p-5 sm:p-6">
              <h2 className="text-xl font-bold tracking-tight text-ink">
                {activeMine.status === "dispatched"
                  ? dict.tanker.positionDispatched
                  : activeMine.position === 1
                    ? dict.tanker.positionNext
                    : dict.tanker.positionLabel}
              </h2>
              {activeMine.status === "queued" && typeof activeMine.position === "number" ? (
                <p className="mt-2 text-5xl font-bold leading-none tabular-nums tracking-tight text-teal">
                  {fmt(dict.tanker.positionValue, { n: activeMine.position })}
                </p>
              ) : null}
              <p className="mt-3 text-sm leading-relaxed text-muted">
                {activeMine.status === "dispatched" ? dict.tanker.dispatchedNote : dict.tanker.activeBody}
              </p>
              <div className="mt-4 rounded-md border border-line bg-paper p-3.5 text-sm">
                <p className="font-bold text-ink">{areaLabel(mineArea)}</p>
                <p className="mt-0.5 text-xs text-muted" dir={lang === "ur" ? "ltr" : "rtl"}>
                  {altLabel(mineArea)}
                </p>
                {activeMine.note ? (
                  <p className="mt-2 whitespace-pre-line break-words text-sm text-ink/85" dir="auto">
                    {activeMine.note}
                  </p>
                ) : null}
              </div>
              {cancelError ? (
                <p role="alert" className="mt-3 flex items-start gap-1.5 text-sm font-medium text-danger">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  {cancelError}
                </p>
              ) : null}
              <button
                type="button"
                onClick={() => void cancelRequest(activeMine)}
                disabled={cancelling}
                className="mt-4 inline-flex min-h-11 items-center justify-center gap-2 rounded-md border border-danger/35 bg-danger-soft px-4 text-sm font-bold text-danger transition-colors hover:border-danger disabled:opacity-60"
              >
                {cancelling ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <XCircle className="h-4 w-4" aria-hidden="true" />}
                {cancelling ? dict.tanker.cancelling : dict.tanker.cancel}
              </button>
              </div>
            </section>
          ) : null}

          {finishedMine && !showForm && mineArea ? (
            <section className="rounded-3xl border border-line bg-card p-5 shadow-[0_1px_0_rgba(14,36,48,0.04)] sm:p-6">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${STATUS_STYLE[finishedMine.status].pill}`}
              >
                {finishedMine.status === "completed" ? dict.tanker.positionCompleted : dict.tanker.positionCancelled}
              </span>
              <h2 className="mt-3 text-xl font-extrabold tracking-tight text-ink">
                {finishedMine.status === "completed" ? dict.tanker.completedNote : dict.tanker.yourRequestHeading}
              </h2>
              <p className="mt-2 text-sm text-muted">
                {areaLabel(mineArea)} · {dict.tanker.status[finishedMine.status]}
              </p>
              <button
                type="button"
                onClick={() => {
                  setFormRequested(true);
                  setError(null);
                }}
                className="mt-4 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-teal px-4 text-sm font-bold text-white transition hover:bg-teal-dark"
              >
                <Truck className="h-4 w-4" aria-hidden="true" />
                {dict.tanker.requestAnother}
              </button>
            </section>
          ) : null}

          {showForm ? (
            <section className="rounded-xl border border-line-strong bg-card p-5 sm:p-6">
              <h2 className="text-xl font-bold tracking-tight text-ink">{dict.tanker.requestHeading}</h2>
              <form onSubmit={onSubmit} noValidate className="mt-4 space-y-4">
                <div>
                  <p className="block text-sm font-bold text-ink">{dict.tanker.areaLabel}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => void detectLocation()}
                      disabled={locating}
                      className="inline-flex min-h-11 items-center gap-2 rounded-md border border-teal/40 bg-teal-soft px-4 text-sm font-bold text-teal transition-colors hover:border-teal disabled:opacity-60"
                    >
                      {locating ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <LocateFixed className="h-4 w-4" aria-hidden="true" />}
                      {locating ? dict.report.locating : dict.report.useLocation}
                    </button>
                    {areaSlug ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-soft px-3 py-1.5 text-sm font-bold text-teal">
                        <MapPin className="h-4 w-4" aria-hidden="true" />
                        {locatedLabel || areas.find((a) => a.slug === areaSlug)?.name_en || areaSlug}
                      </span>
                    ) : (
                      <span className="text-sm text-muted">{dict.report.useLocationHint ?? "Use your location to detect your area."}</span>
                    )}
                  </div>
                </div>
                <div>
                  <label htmlFor="tanker-note" className="block text-sm font-bold text-ink">
                    {dict.tanker.noteLabel}
                  </label>
                  <textarea
                    id="tanker-note"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    maxLength={280}
                    rows={3}
                    placeholder={dict.tanker.notePlaceholder}
                    className="field mt-1.5 resize-y"
                  />
                  <p className="mt-1 text-end text-[11px] tabular-nums text-muted" dir="ltr">
                    {note.length}/280
                  </p>
                </div>
                {error ? (
                  <p role="alert" className="flex items-start gap-1.5 rounded-xl border border-danger/30 bg-danger-soft px-3 py-2 text-sm font-semibold text-danger">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    {error}
                  </p>
                ) : null}
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-md bg-teal px-5 text-sm font-bold text-white transition-colors hover:bg-teal-dark disabled:opacity-60"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      {dict.tanker.submitting}
                    </>
                  ) : (
                    <>
                      <Truck className="h-4 w-4" aria-hidden="true" />
                      {dict.tanker.submit}
                    </>
                  )}
                </button>
                <p className="text-xs leading-relaxed text-muted">{dict.tanker.demoNote}</p>
              </form>
            </section>
          ) : null}

          <section className="rounded-xl border border-line bg-paper p-5">
            <h2 className="text-base font-bold text-ink">{dict.tanker.howHeading}</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-muted">{dict.tanker.howBody}</p>
            <p className="mt-3 flex items-start gap-1.5 text-xs leading-relaxed text-muted">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {dict.tanker.demoNote}
            </p>
          </section>
        </div>

        {/* Queue column */}
        <div className="space-y-5">
          <section className="rounded-xl border border-line-strong bg-card p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold tracking-tight text-ink">{dict.tanker.queueHeading}</h2>
                <p className="mt-1 text-sm text-muted">{dict.tanker.queueSubheading}</p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <span className="inline-flex items-center gap-1 rounded-full border border-teal/25 bg-teal-soft px-2.5 py-1 text-[11px] font-bold text-teal">
                  {fmt(dict.tanker.countsQueued, { n: queue.counts.queued })}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-amber/30 bg-amber-soft px-2.5 py-1 text-[11px] font-bold text-amber-strong">
                  {fmt(dict.tanker.countsDispatched, { n: queue.counts.dispatched })}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-green/25 bg-green-soft px-2.5 py-1 text-[11px] font-bold text-green">
                  {fmt(dict.tanker.countsCompleted, { n: queue.counts.completed })}
                </span>
              </div>
            </div>

            {activeList.length === 0 ? (
              <p className="mt-4 rounded-2xl border border-dashed border-line bg-paper/50 px-4 py-6 text-center text-sm text-muted">
                {dict.tanker.queueEmpty}
              </p>
            ) : (
              <ol className="mt-4 space-y-2.5">
                {activeList.map((r) => (
                  <TankerRow key={r.id} request={r} lang={lang} />
                ))}
              </ol>
            )}
          </section>

          {historyList.length > 0 ? (
            <section className="rounded-3xl border border-line bg-card p-5 sm:p-6">
              <h2 className="text-base font-extrabold text-ink">{dict.tanker.historyHeading}</h2>
              <ol className="mt-3 space-y-2.5">
                {historyList.map((r) => (
                  <TankerRow key={r.id} request={r} lang={lang} />
                ))}
              </ol>
            </section>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function TankerRow({ request, lang }: { request: PublicTankerRequest; lang: "en" | "ur" }) {
  const { dict } = useDict();
  const style = STATUS_STYLE[request.status];
  const Icon = style.Icon;
  const primary = lang === "ur" ? request.area_name_ur : request.area_name_en;
  const alt = lang === "ur" ? request.area_name_en : request.area_name_ur;
  const showPosition = request.status === "queued" && typeof request.position === "number";
  return (
    <li
      className={`flex items-start gap-3 rounded-lg border px-3.5 py-3 ${
        request.is_mine ? "border-teal bg-teal-soft/50" : "border-line bg-paper"
      }`}
    >
      <span
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-sm font-bold tabular-nums ${
          showPosition ? "bg-navy text-white" : style.icon
        }`}
        aria-label={showPosition ? fmt(dict.tanker.positionLabel, {}) : dict.tanker.status[request.status]}
      >
        {showPosition ? fmt(dict.tanker.queuePosition, { n: request.position ?? 0 }) : <Icon className="h-4 w-4" aria-hidden="true" />}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <p className="text-sm font-extrabold text-ink">{primary}</p>
          <span className="text-xs text-muted" dir={lang === "ur" ? "ltr" : "rtl"}>
            {alt}
          </span>
          {request.is_mine ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-teal px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-white">
              <Users className="h-3 w-3" aria-hidden="true" />
              {dict.tanker.you}
            </span>
          ) : null}
          {request.is_demo ? <DemoBadge /> : null}
        </div>
        {request.note ? (
          <p className="mt-1 break-words text-xs leading-relaxed text-muted" dir="auto">
            {request.note}
          </p>
        ) : null}
        <p className="mt-1.5 inline-flex items-center gap-1.5">
          <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-bold ${style.pill}`}>
            <MapPin className="h-3 w-3" aria-hidden="true" />
            {dict.tanker.status[request.status]}
          </span>
        </p>
      </div>
    </li>
  );
}
