"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Droplet,
  Droplets,
  Info,
  MapPin,
  Share2,
  Sparkles,
  Users,
} from "lucide-react";
import {
  DemoBadge,
  EtaCallout,
  StatusBadge,
  StreakPill,
  TypeBadge,
  TypeIcon,
} from "@/components/badges";
import { ComplaintDrafter } from "@/components/area/complaint-drafter";
import { DayStrip, StreakDrops } from "@/components/day-strip";
import { useDict } from "@/components/dictionary-provider";
import { areaName } from "@/lib/areas";
import { fmt } from "@/lib/dictionary";
import { formatKarachiDateTime, shortAgo } from "@/lib/dates";
import { addConfirmedId, useConfirmedIds, useDeviceId } from "@/lib/client/device";
import { buildAreaShareText, whatsappUrl } from "@/lib/share";
import type { AreaDetail, AreaSummary, PublicReport } from "@/lib/types";

type DetailPayload = {
  area: AreaDetail["area"];
  summary: AreaSummary;
  reports: PublicReport[];
  window: string[];
  missed_by_day: Record<string, number>;
  today: string;
};

function applyDetail(detail: AreaDetail): DetailPayload {
  return {
    area: detail.area,
    summary: detail.summary,
    reports: detail.reports,
    window: detail.window,
    missed_by_day: detail.missed_by_day,
    today: detail.today,
  };
}

export function AreaView({ initial }: { initial: AreaDetail }) {
  const { lang, dict, rtl } = useDict();
  const [detail, setDetail] = useState<DetailPayload>(() => applyDetail(initial));
  const [confirming, setConfirming] = useState<Record<string, boolean>>({});
  const [confirmError, setConfirmError] = useState<Record<string, string>>({});
  const [justConfirmed, setJustConfirmed] = useState<Record<string, boolean>>({});
  const deviceId = useDeviceId();
  const confirmedLocal = useConfirmedIds();

  // Soft polling so admin updates and new confirmations appear automatically.
  useEffect(() => {
    let stopped = false;
    const slug = initial.area.slug;
    const tick = async () => {
      if (document.hidden) return;
      try {
        const res = await fetch(`/api/areas/${encodeURIComponent(slug)}`, { cache: "no-store" });
        if (!res.ok) return;
        const json = (await res.json()) as Partial<DetailPayload>;
        if (!stopped && json.area && json.summary && Array.isArray(json.reports) && json.window && json.missed_by_day) {
          setDetail({
            area: json.area,
            summary: json.summary,
            reports: json.reports,
            window: json.window,
            missed_by_day: json.missed_by_day,
            today: json.today ?? detail.today,
          });
        }
      } catch {
        // keep last good data
      }
    };
    const id = window.setInterval(tick, 15000);
    return () => {
      stopped = true;
      window.clearInterval(id);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initial.area.slug]);

  const { area, summary, reports, window: windowDates, missed_by_day } = detail;
  const displayName = areaName(area, lang);
  const altName = lang === "ur" ? area.name_en : area.name_ur;
  const hasGotToday = reports.some(
    (r) => r.type === "got_water" && r.report_date === detail.today,
  );

  const latestUpdate = useMemo(() => {
    const active = reports
      .filter((r) => r.type === "missed_water" && r.status !== "resolved")
      .filter((r) => r.eta_text || r.admin_note)
      .sort((a, b) => (a.updated_at < b.updated_at ? 1 : -1));
    return active[0] ?? null;
  }, [reports]);

  const missedReports = reports.filter((r) => r.type === "missed_water").length;
  const gotReports = reports.filter((r) => r.type === "got_water").length;

  async function confirmReport(report: PublicReport) {
    if (!deviceId) return;
    setConfirmError((prev) => {
      const next = { ...prev };
      delete next[report.id];
      return next;
    });
    if (confirmedLocal.includes(report.id)) {
      setConfirmError((prev) => ({ ...prev, [report.id]: dict.area.confirmAlready }));
      return;
    }
    setConfirming((prev) => ({ ...prev, [report.id]: true }));
    try {
      const res = await fetch(`/api/reports/${report.id}/confirm`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ device_id: deviceId }),
      });
      const json = (await res.json().catch(() => null)) as
        | { confirmed?: boolean; already?: boolean; confirmations?: number; error?: string }
        | null;
      if (!res.ok || !json?.confirmed) {
        const code = json?.error ?? "";
        const table = dict.errors as Record<string, string>;
        setConfirmError((prev) => ({
          ...prev,
          [report.id]: (code && table[code]) || dict.errors.generic,
        }));
        return;
      }
      addConfirmedId(report.id);
      setJustConfirmed((prev) => ({ ...prev, [report.id]: !json.already }));
      if (json.already) {
        setConfirmError((prev) => ({ ...prev, [report.id]: dict.area.confirmAlready }));
      }
      const count = typeof json.confirmations === "number" ? json.confirmations : report.confirmations + 1;
      setDetail((prev) => ({
        ...prev,
        reports: prev.reports.map((r) => (r.id === report.id ? { ...r, confirmations: count } : r)),
      }));
    } catch {
      setConfirmError((prev) => ({ ...prev, [report.id]: dict.errors.network }));
    } finally {
      setConfirming((prev) => ({ ...prev, [report.id]: false }));
    }
  }

  function shareArea() {
    const url = `${window.location.origin}/areas/${area.slug}`;
    const text = buildAreaShareText(lang, displayName, summary.streak, url);
    window.open(whatsappUrl(text), "_blank", "noopener,noreferrer");
  }

  const streakHero =
    summary.streak === 1 ? dict.area.streakDaysOne : fmt(dict.area.streakDays, { n: summary.streak });

  return (
    <div className="mx-auto max-w-6xl px-4 py-7 sm:px-6 sm:py-9">
      {/* Breadcrumb / back */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/map"
          className="inline-flex min-h-10 items-center gap-1.5 rounded-full px-2 text-sm font-bold text-teal hover:underline"
        >
          <ArrowLeft className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
          {dict.area.backToMap}
        </Link>
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted">
          <span className="relative flex h-2 w-2" aria-hidden="true">
            <span className="absolute inline-flex h-full w-full rounded-full bg-green opacity-60" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-green" />
          </span>
          {dict.area.autoRefresh}
        </span>
      </div>

      {/* Header */}
      <header className="mt-3 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-teal/20 bg-teal-soft px-3 py-1 text-xs font-bold text-teal">
              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
              {dict.area.communityArea}
            </span>
            {area.is_demo ? <DemoBadge /> : null}
          </div>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
            {displayName}
          </h1>
          <p className="mt-1 text-sm text-muted">
            <span dir={lang === "ur" ? "ltr" : "rtl"}>{altName}</span> · Karachi · {dict.common.basedOnCommunity}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={shareArea}
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-green/30 bg-green-soft px-4 text-sm font-bold text-green transition hover:border-green"
          >
            <Share2 className="h-4 w-4" aria-hidden="true" />
            {dict.area.shareButton}
          </button>
          <Link
            href={`/report?area=${encodeURIComponent(area.slug)}`}
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-teal px-4 text-sm font-bold text-white shadow-sm transition hover:bg-teal-dark"
          >
            <Droplets className="h-4 w-4" aria-hidden="true" />
            {dict.common.reportCta}
          </Link>
        </div>
      </header>

      {/* Streak + 7-day heat */}
      <section className="mt-6 grid gap-4 lg:grid-cols-[1.05fr_0.95fr]">
        <div
          className={`relative overflow-hidden rounded-3xl border p-5 sm:p-6 ${
            summary.streak > 0
              ? "border-amber/30 bg-gradient-to-br from-amber-soft via-card to-card"
              : "border-line bg-card"
          }`}
        >
          <div
            className="pointer-events-none absolute -end-12 -top-12 h-44 w-44 rounded-full bg-amber-soft/80 blur-2xl"
            aria-hidden="true"
          />
          <div className="relative">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-muted">
                  {dict.area.streakHeading}
                </p>
                <p className="mt-1 text-sm text-muted">{dict.common.basedOnCommunity}</p>
              </div>
              <span
                className={`flex h-11 w-11 items-center justify-center rounded-2xl ${
                  summary.streak > 0 ? "bg-amber text-white" : "bg-paper text-muted"
                }`}
              >
                <Droplet className="h-6 w-6 fill-current" aria-hidden="true" />
              </span>
            </div>

            {summary.streak > 0 ? (
              <>
                <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <p className="text-5xl font-extrabold leading-none tracking-tight text-amber-strong sm:text-6xl">
                      {summary.streak}
                    </p>
                    <p className="mt-2 text-lg font-extrabold text-ink">{streakHero}</p>
                  </div>
                  <StreakPill streak={summary.streak} />
                </div>
                <div className="mt-4">
                  <StreakDrops streak={summary.streak} />
                </div>
              </>
            ) : (
              <>
                <p className="mt-4 text-2xl font-extrabold tracking-tight text-ink">
                  {dict.area.streakZero}
                </p>
                <p className="mt-2 text-sm text-muted">
                  {hasGotToday ? dict.area.streakZeroGotToday : dict.area.streakZeroNoReport}
                </p>
              </>
            )}

            <p className="mt-4 border-t border-line/80 pt-3 text-xs leading-relaxed text-muted">
              {dict.area.streakExplain}
            </p>

            <div className="mt-4 grid grid-cols-3 gap-2">
              <div className="rounded-xl border border-line/80 bg-card/80 p-2.5">
                <p className="text-lg font-extrabold tabular-nums text-ink">{summary.active_missed}</p>
                <p className="text-[11px] font-medium leading-tight text-muted">{dict.map.legendMissed}</p>
              </div>
              <div className="rounded-xl border border-line/80 bg-card/80 p-2.5">
                <p className="text-lg font-extrabold tabular-nums text-amber-strong">{summary.missed_last_7}</p>
                <p className="text-[11px] font-medium leading-tight text-muted">7 {dict.common.days}</p>
              </div>
              <div className="rounded-xl border border-line/80 bg-card/80 p-2.5">
                <p className="text-lg font-extrabold tabular-nums text-green">{gotReports}</p>
                <p className="text-[11px] font-medium leading-tight text-muted">{dict.typeShort.got_water}</p>
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-4">
          <div className="rounded-3xl border border-line bg-card p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-extrabold text-ink">{dict.area.missed7Count.replace("{n}", String(summary.missed_last_7))}</h2>
              <Clock className="h-4 w-4 text-muted" aria-hidden="true" />
            </div>
            <p className="mt-1 text-xs text-muted">
              {fmt(dict.area.missed7, { n: Object.values(missed_by_day).filter((c) => c > 0).length })}
            </p>
            <div className="mt-4">
              <DayStrip window={windowDates} byDay={missed_by_day} lang={lang} />
            </div>
            <p className="mt-3 text-[11px] leading-relaxed text-muted">{dict.common.demoLong}</p>
          </div>

          {latestUpdate ? (
            <EtaCallout eta={latestUpdate.eta_text} note={latestUpdate.admin_note} />
          ) : (
            <p className="rounded-2xl border border-dashed border-line bg-paper/50 px-4 py-3 text-xs leading-relaxed text-muted">
              {dict.area.adminHidden}
            </p>
          )}
        </div>
      </section>

      {/* Body */}
      <div className="mt-8 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_420px]">
        {/* Reports */}
        <section aria-labelledby="reports-heading" className="min-w-0">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 id="reports-heading" className="text-2xl font-extrabold tracking-tight text-ink">
                {dict.area.reportsHeading}
              </h2>
              <p className="mt-1 text-sm text-muted">{dict.area.reportsSubheading}</p>
            </div>
            <div className="flex flex-wrap gap-1.5 text-[11px] font-bold">
              <span className="rounded-full border border-amber/25 bg-amber-soft px-2.5 py-1 text-amber-strong">
                {missedReports} · {dict.typeShort.missed_water}
              </span>
              <span className="rounded-full border border-green/25 bg-green-soft px-2.5 py-1 text-green">
                {gotReports} · {dict.typeShort.got_water}
              </span>
            </div>
          </div>

          {reports.length === 0 ? (
            <div className="mt-5 rounded-3xl border border-dashed border-line bg-card p-8 text-center">
              <p className="text-sm text-muted">{dict.area.noReports}</p>
              <Link
                href={`/report?area=${encodeURIComponent(area.slug)}`}
                className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl bg-teal px-4 text-sm font-bold text-white"
              >
                {dict.common.reportCta}
                <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
              </Link>
            </div>
          ) : (
            <ul className="mt-4 space-y-3">
              {reports.map((r) => {
                const canConfirm = r.type === "missed_water" && r.status !== "resolved";
                const isConfirming = Boolean(confirming[r.id]);
                const already = confirmedLocal.includes(r.id);
                const just = Boolean(justConfirmed[r.id]);
                const errMsg = confirmError[r.id];
                const confirmLabel = isConfirming
                  ? dict.area.confirming
                  : just || already
                    ? dict.area.confirmed
                    : dict.area.confirm;
                return (
                  <li
                    key={r.id}
                    className={`rounded-3xl border bg-card p-4 shadow-[0_1px_0_rgba(14,36,48,0.03)] sm:p-5 ${
                      r.type === "missed_water" && r.status !== "resolved"
                        ? "border-amber/30"
                        : "border-line"
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <TypeBadge type={r.type} />
                        <StatusBadge status={r.status} />
                        {r.is_demo ? <DemoBadge /> : null}
                      </div>
                      <span className="text-xs font-medium text-muted" title={formatKarachiDateTime(r.created_at, lang)}>
                        {shortAgo(r.created_at, lang)}
                      </span>
                    </div>

                    {r.note ? (
                      <p
                        className="mt-3 rounded-2xl bg-paper/60 px-3.5 py-2.5 text-sm leading-relaxed text-ink"
                        dir="auto"
                      >
                        {r.note}
                      </p>
                    ) : null}

                    {r.photo_url ? (
                      <a
                        href={r.photo_url}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-3 block overflow-hidden rounded-2xl border border-line"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={r.photo_url}
                          alt={dict.area.photoAlt}
                          loading="lazy"
                          className="max-h-72 w-full object-cover"
                        />
                      </a>
                    ) : null}

                    {r.ai_label ? (
                      <p className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-teal/20 bg-teal-soft/60 px-2.5 py-1 text-[11px] font-semibold text-teal">
                        <Sparkles className="h-3 w-3" aria-hidden="true" />
                        {fmt(dict.area.aiSuggestionLabel, {
                          type: dict.typeShort[r.ai_label as keyof typeof dict.typeShort] ?? r.ai_label,
                        })}
                        {typeof r.ai_confidence === "number"
                          ? ` (${Math.round(r.ai_confidence * 100)}%)`
                          : ""}
                      </p>
                    ) : null}

                    {r.eta_text || r.admin_note ? (
                      <div className="mt-3 rounded-2xl border border-amber/25 bg-amber-soft/50 px-3.5 py-2.5 text-sm">
                        <p className="text-[11px] font-bold uppercase tracking-wide text-amber-strong">
                          {dict.area.etaHeading}
                        </p>
                        {r.eta_text ? (
                          <p className="mt-0.5 font-bold text-ink">
                            <span className="text-amber-strong">{dict.area.etaLabel}: </span>
                            {r.eta_text}
                          </p>
                        ) : null}
                        {r.admin_note ? (
                          <p className="mt-0.5 text-ink/80">
                            <span className="font-semibold text-amber-strong">{dict.area.adminNoteLabel}: </span>
                            {r.admin_note}
                          </p>
                        ) : null}
                      </div>
                    ) : null}

                    <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-line/70 pt-3">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink/75">
                        <Users className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
                        {r.confirmations === 1
                          ? dict.area.confirmationsCountOne
                          : fmt(dict.area.confirmationsCount, { n: r.confirmations })}
                      </span>

                      {canConfirm ? (
                        <button
                          type="button"
                          onClick={() => confirmReport(r)}
                          disabled={isConfirming || already || !deviceId}
                          aria-label={`${dict.area.confirm}: ${dict.typeShort[r.type]}, ${shortAgo(r.created_at, lang)}`}
                          className={`inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 text-sm font-bold transition disabled:cursor-default ${
                            already || just
                              ? "border border-green/30 bg-green-soft text-green"
                              : "border border-amber/40 bg-amber-soft text-amber-strong hover:border-amber hover:bg-amber"
                          } ${!already && !just ? "hover:text-white" : ""}`}
                        >
                          {isConfirming ? (
                            <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden="true" />
                          ) : already || just ? (
                            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                          ) : (
                            <Check className="h-4 w-4" aria-hidden="true" />
                          )}
                          {confirmLabel}
                        </button>
                      ) : r.status === "resolved" && r.type === "missed_water" ? (
                        <span className="text-[11px] font-medium text-muted">{dict.area.confirmResolved}</span>
                      ) : null}
                    </div>

                    {just ? (
                      <p role="status" className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-green">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        {dict.area.confirmThanks}
                      </p>
                    ) : null}
                    {errMsg ? (
                      <p role="alert" className="mt-2 flex items-start gap-1.5 text-xs font-semibold text-danger">
                        <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        {errMsg}
                      </p>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}

          <p className="mt-4 flex items-start gap-2 rounded-2xl border border-line/80 bg-card/60 px-3.5 py-2.5 text-xs leading-relaxed text-muted">
            <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            {dict.area.shareBody} · {dict.footer.disclaimer}
          </p>
        </section>

        {/* Complaint drafter + side info */}
        <aside className="min-w-0 space-y-4 lg:sticky lg:top-24">
          <ComplaintDrafter slug={area.slug} defaultLang={lang} />

          <div className="rounded-3xl border border-line bg-card p-4 sm:p-5">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-soft text-teal">
                <TypeIcon type="missed_water" className="h-4 w-4" />
              </span>
              <p className="text-sm font-extrabold text-ink">{dict.area.shareHeading}</p>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-muted">{dict.area.shareBody}</p>
            <button
              type="button"
              onClick={shareArea}
              className="mt-3 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-green/30 bg-green-soft px-4 text-sm font-bold text-green transition hover:border-green"
            >
              <Share2 className="h-4 w-4" aria-hidden="true" />
              {dict.area.shareButton}
            </button>
            <p className="mt-2 text-[11px] leading-relaxed text-muted" dir={rtl ? "rtl" : "ltr"}>
              {dict.common.demoLong}
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
