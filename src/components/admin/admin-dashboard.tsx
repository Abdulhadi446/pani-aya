"use client";

import { useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  CloudRain,
  Droplets,
  ExternalLink,
  Flame,
  Loader2,
  LogOut,
  RefreshCw,
  Save,
  ShieldCheck,
  Sparkles,
  Truck,
  Users,
} from "lucide-react";
import { DemoBadge, StatusBadge, TypeBadge, UrgencyBadge } from "@/components/badges";
import { useDict } from "@/components/dictionary-provider";
import { areaName } from "@/lib/areas";
import { fmt } from "@/lib/dictionary";
import { formatKarachiDateTime, shortAgo } from "@/lib/dates";
import type {
  AppStats,
  AreaSummary,
  PublicReport,
  PublicTankerRequest,
  ReportStatus,
  TankerQueuePayload,
  TankerStatus,
} from "@/lib/types";

type QueueFilter = "all" | "active" | "other";

const ALL_STATUSES: ReportStatus[] = ["new", "seen", "dispatched", "resolved"];

type UpdateResult = {
  ok?: boolean;
  error?: string;
  report?: PublicReport;
};

export function AdminDashboard({
  initialSummaries,
  initialReports,
  initialStats,
  initialTankers,
}: {
  initialSummaries: AreaSummary[];
  initialReports: PublicReport[];
  initialStats: AppStats;
  initialTankers: TankerQueuePayload;
}) {
  const { dict, lang } = useDict();
  const router = useRouter();
  const [summaries, setSummaries] = useState(initialSummaries);
  const [reports, setReports] = useState(initialReports);
  const [stats, setStats] = useState(initialStats);
  const [tankers, setTankers] = useState(initialTankers);
  const [filter, setFilter] = useState<QueueFilter>("all");
  const [refreshing, setRefreshing] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const heat = useMemo(
    () =>
      [...summaries]
        .filter((a) => a.missed_last_7 > 0)
        .sort((a, b) => b.missed_last_7 - a.missed_last_7 || b.streak - a.streak),
    [summaries],
  );
  const heatMax = Math.max(1, ...heat.map((a) => a.missed_last_7));

  const activeCount = reports.filter((r) => r.type === "missed_water" && r.status !== "resolved").length;
  const otherCount = reports.length - activeCount;

  const visible = useMemo(() => {
    if (filter === "active") {
      return reports.filter((r) => r.type === "missed_water" && r.status !== "resolved");
    }
    if (filter === "other") {
      return reports.filter((r) => !(r.type === "missed_water" && r.status !== "resolved"));
    }
    return reports;
  }, [reports, filter]);

  async function refresh() {
    setRefreshing(true);
    try {
      const res = await fetch("/api/admin/overview", { cache: "no-store" });
      if (res.status === 401) {
        router.replace("/admin/login");
        router.refresh();
        return;
      }
      if (res.ok) {
        const json = (await res.json()) as {
          summaries?: AreaSummary[];
          reports?: PublicReport[];
          stats?: AppStats;
          tankers?: TankerQueuePayload;
        };
        if (Array.isArray(json.summaries) && Array.isArray(json.reports) && json.stats) {
          setSummaries(json.summaries);
          setReports(json.reports);
          setStats(json.stats);
        }
        if (json.tankers && Array.isArray(json.tankers.queue)) setTankers(json.tankers);
      }
    } catch {
      // keep last good data
    } finally {
      setRefreshing(false);
    }
  }

  async function logout() {
    setLoggingOut(true);
    try {
      await fetch("/api/admin/logout", { method: "POST" });
    } catch {
      // ignore — still navigate to login
    }
    router.replace("/admin/login");
    router.refresh();
  }

  function applyUpdate(report: PublicReport, patch: Partial<PublicReport>) {
    setReports((prev) => prev.map((r) => (r.id === report.id ? { ...r, ...patch } : r)));
    router.refresh();
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-7 sm:px-6 sm:py-9">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-teal/20 bg-teal-soft px-3 py-1 text-xs font-bold text-teal">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            {dict.admin.adminBadge}
          </span>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
            {dict.admin.dashboardTitle}
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-muted sm:text-base">{dict.admin.dashboardSubtitle}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={refresh}
            disabled={refreshing}
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line bg-card px-4 text-sm font-bold text-ink transition hover:border-teal hover:text-teal disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} aria-hidden="true" />
            {refreshing ? dict.admin.refreshing : dict.admin.refresh}
          </button>
          <button
            type="button"
            onClick={logout}
            disabled={loggingOut}
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-danger/25 bg-danger-soft px-4 text-sm font-bold text-danger transition hover:border-danger disabled:opacity-60"
          >
            <LogOut className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
            {dict.admin.logout}
          </button>
        </div>
      </div>

      {/* KPIs */}
      <section className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard
          label={dict.admin.kpiActiveMissed}
          value={String(stats.active_missed)}
          icon={<Droplets className="h-4 w-4" aria-hidden="true" />}
          tone="bg-amber-soft text-amber-strong"
        />
        <KpiCard
          label={dict.admin.kpiAreasToday}
          value={String(stats.areas_missed_today)}
          icon={<CloudRain className="h-4 w-4" aria-hidden="true" />}
          tone="bg-teal-soft text-teal"
        />
        <KpiCard
          label={dict.admin.kpiLongestStreak}
          value={stats.longest_streak > 0 ? `${stats.longest_streak}` : "0"}
          sub={
            stats.longest_streak > 0 && stats.longest_streak_area
              ? areaName(stats.longest_streak_area, lang)
              : dict.home.statLongestStreakNone
          }
          icon={<Flame className="h-4 w-4" aria-hidden="true" />}
          tone="bg-amber-soft text-amber-strong"
        />
        <KpiCard
          label={dict.admin.kpiResolved24h}
          value={String(stats.resolved_last_24h)}
          icon={<CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
          tone="bg-green-soft text-green"
        />
      </section>

      {/* 7-day heat */}
      <section className="mt-6 rounded-3xl border border-line bg-card p-4 sm:p-5">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-lg font-extrabold tracking-tight text-ink">{dict.admin.heatHeading}</h2>
            <p className="mt-1 text-xs leading-relaxed text-muted">{dict.admin.heatSubheading}</p>
          </div>
          <span className="text-[11px] font-medium text-muted">{dict.common.demoLong}</span>
        </div>

        {heat.length === 0 ? (
          <p className="mt-4 rounded-2xl border border-dashed border-line bg-paper/50 px-4 py-5 text-sm text-muted">
            {dict.admin.heatEmpty}
          </p>
        ) : (
          <ul className="mt-4 grid gap-x-6 gap-y-2.5 sm:grid-cols-2">
            {heat.map((a) => {
              const pct = Math.max(8, Math.round((a.missed_last_7 / heatMax) * 100));
              return (
                <li key={a.slug} className="flex items-center gap-3">
                  <Link
                    href={`/areas/${a.slug}`}
                    className="w-28 shrink-0 truncate text-sm font-bold text-ink hover:text-teal hover:underline sm:w-36"
                  >
                    {areaName(a, lang)}
                  </Link>
                  <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-paper" aria-hidden="true">
                    <div
                      className="heat-bar h-full rounded-full"
                      style={{ width: `${a.streak > 0 ? pct : Math.max(5, pct * 0.6)}%` }}
                    />
                  </div>
                  <span className="w-14 shrink-0 text-end text-xs font-extrabold tabular-nums text-amber-strong">
                    {a.missed_last_7}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Tanker requests */}
      <TankerAdminSection tankers={tankers} onQueueChange={setTankers} />

      {/* Queue */}
      <section className="mt-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight text-ink">{dict.admin.queueHeading}</h2>
            <p className="mt-1 text-sm text-muted">{dict.admin.queueSubheading}</p>
          </div>
          <div
            role="group"
            aria-label={dict.admin.filterLabel}
            className="-mx-1 flex items-center gap-2 overflow-x-auto px-1 pb-1"
          >
            {(
              [
                { key: "all", label: dict.admin.queueFilterAll, count: reports.length },
                { key: "active", label: dict.admin.queueFilterActive, count: activeCount },
                { key: "other", label: dict.admin.queueFilterOther, count: otherCount },
              ] as Array<{ key: QueueFilter; label: string; count: number }>
            ).map((f) => {
              const active = filter === f.key;
              return (
                <button
                  key={f.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFilter(f.key)}
                  className={`inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm font-bold transition ${
                    active
                      ? "border-teal bg-teal text-white shadow-sm"
                      : "border-line bg-card text-ink/80 hover:border-teal/50 hover:text-teal"
                  }`}
                >
                  {f.label}
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[11px] font-extrabold tabular-nums ${
                      active ? "bg-white/20 text-white" : "bg-teal-soft text-teal"
                    }`}
                  >
                    {f.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {visible.length === 0 ? (
          <p className="mt-4 rounded-3xl border border-dashed border-line bg-card px-4 py-8 text-center text-sm text-muted">
            {dict.admin.queueEmpty}
          </p>
        ) : (
          <ul className="mt-4 space-y-4">
            {visible.map((r) => (
              <AdminReportCard
                key={`${r.id}-${r.updated_at}-${r.status}-${r.eta_text ?? ""}-${r.admin_note ?? ""}`}
                report={r}
                onUpdated={applyUpdate}
              />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function KpiCard({
  label,
  value,
  sub,
  icon,
  tone,
}: {
  label: string;
  value: string;
  sub?: string;
  icon: ReactNode;
  tone: string;
}) {
  return (
    <div className="rounded-2xl border border-line bg-card p-4 shadow-[0_1px_0_rgba(14,36,48,0.04)]">
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-semibold leading-snug text-muted">{label}</p>
        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${tone}`}>{icon}</span>
      </div>
      <p className="mt-2 text-3xl font-extrabold tabular-nums leading-none tracking-tight text-ink">{value}</p>
      {sub ? <p className="mt-1.5 truncate text-xs font-bold text-teal">{sub}</p> : null}
    </div>
  );
}

function AdminReportCard({
  report,
  onUpdated,
}: {
  report: PublicReport;
  onUpdated: (report: PublicReport, patch: Partial<PublicReport>) => void;
}) {
  const { dict, lang } = useDict();
  const router = useRouter();

  const [status, setStatus] = useState<ReportStatus>(report.status);
  const [etaText, setEtaText] = useState(report.eta_text ?? "");
  const [adminNote, setAdminNote] = useState(report.admin_note ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<number | null>(null);

  const dirty =
    status !== report.status ||
    etaText.trim() !== (report.eta_text ?? "") ||
    adminNote.trim() !== (report.admin_note ?? "");

  const areaLabel = lang === "ur" ? report.area_name_ur : report.area_name_en;
  const altArea = lang === "ur" ? report.area_name_en : report.area_name_ur;

  async function save() {
    if (saving || !dirty) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/reports/${report.id}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          eta_text: etaText.trim() ? etaText.trim() : null,
          admin_note: adminNote.trim() ? adminNote.trim() : null,
        }),
      });
      const json = (await res.json().catch(() => null)) as UpdateResult | null;
      if (res.status === 401) {
        toast.error(dict.admin.loginUnauthorized);
        router.replace("/admin/login");
        router.refresh();
        return;
      }
      if (!res.ok || !json?.ok || !json.report) {
        const code = json?.error ?? "";
        const message =
          code === "invalid_status"
            ? dict.admin.invalidStatus
            : code === "unauthorized"
              ? dict.admin.loginUnauthorized
              : dict.admin.saveFailed;
        setError(message);
        return;
      }
      const updated = json.report;
      onUpdated(report, {
        status: updated.status,
        eta_text: updated.eta_text,
        admin_note: updated.admin_note,
        updated_at: updated.updated_at,
        resolved_at: updated.resolved_at,
      });
      setSavedAt(Date.now());
      toast.success(dict.admin.saved);
    } catch {
      setError(dict.errors.network);
    } finally {
      setSaving(false);
    }
  }

  return (
    <li
      className={`rounded-3xl border bg-card shadow-[0_1px_0_rgba(14,36,48,0.04)] ${
        report.type === "missed_water" && report.status !== "resolved"
          ? "border-amber/35"
          : "border-line"
      }`}
    >
      <div className="grid gap-5 p-4 sm:p-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        {/* Details */}
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <TypeBadge type={report.type} />
            <StatusBadge status={report.status} />
            {report.is_demo ? <DemoBadge /> : null}
            <span className="inline-flex items-center gap-1 rounded-full border border-line bg-paper/60 px-2.5 py-1 text-[11px] font-bold text-ink/75">
              <Users className="h-3 w-3 text-muted" aria-hidden="true" />
              {fmt(dict.admin.confirmations, { n: report.confirmations })}
            </span>
          </div>

          <div className="mt-3 flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <Link
              href={`/areas/${report.area_slug}`}
              className="inline-flex items-center gap-1 text-lg font-extrabold text-ink underline-offset-4 hover:text-teal hover:underline"
            >
              {areaLabel}
              <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
            </Link>
            <span className="text-xs text-muted" dir={lang === "ur" ? "ltr" : "rtl"}>
              {altArea}
            </span>
          </div>

          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
            <span>{fmt(dict.admin.created, { time: formatKarachiDateTime(report.created_at, lang) })}</span>
            <span aria-hidden="true">·</span>
            <span>{shortAgo(report.created_at, lang)}</span>
            {report.status === "resolved" && report.resolved_at ? (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-green">
                  {fmt(dict.admin.resolvedAt, { time: shortAgo(report.resolved_at, lang) })}
                </span>
              </>
            ) : null}
          </p>

          <div className="mt-3 rounded-2xl border border-line/80 bg-paper/50 px-3.5 py-3">
            <p className="text-[11px] font-bold uppercase tracking-wide text-muted">{dict.admin.note}</p>
            <p className="mt-1 whitespace-pre-line break-words text-sm leading-relaxed text-ink" dir="auto">
              {report.note ?? <span className="italic text-muted">{dict.admin.noNote}</span>}
            </p>
          </div>

          {report.photo_url ? (
            <div className="mt-3">
              <a
                href={report.photo_url}
                target="_blank"
                rel="noreferrer"
                className="group inline-flex items-center gap-2 rounded-xl border border-line bg-paper/40 p-2 pe-3 text-xs font-bold text-teal hover:border-teal"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={report.photo_url}
                  alt={dict.area.photoAlt}
                  loading="lazy"
                  className="h-14 w-20 rounded-lg object-cover"
                />
                <span className="inline-flex items-center gap-1">
                  {dict.admin.viewPhoto}
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </span>
              </a>
            </div>
          ) : null}

          {report.ai_label || report.ai_urgency ? (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {report.ai_label ? (
                <p className="inline-flex items-center gap-1.5 rounded-full border border-teal/20 bg-teal-soft/60 px-2.5 py-1 text-[11px] font-semibold text-teal">
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                  {fmt(dict.admin.aiMeta, {
                    type: dict.typeShort[report.ai_label as keyof typeof dict.typeShort] ?? report.ai_label,
                    confidence: Math.round((report.ai_confidence ?? 0) * 100),
                  })}
                </p>
              ) : null}
              {report.ai_urgency ? (
                <span className="inline-flex items-center gap-1.5">
                  <UrgencyBadge urgency={report.ai_urgency} />
                  <span className="text-[11px] font-semibold text-muted">
                    {fmt(dict.admin.aiUrgencyMeta, { urgency: dict.urgency[report.ai_urgency] })}
                  </span>
                </span>
              ) : null}
            </div>
          ) : null}

          {report.eta_text || report.admin_note ? (
            <div className="mt-3 rounded-2xl border border-amber/25 bg-amber-soft/50 px-3.5 py-2.5 text-xs leading-relaxed">
              <p className="font-bold uppercase tracking-wide text-amber-strong">{dict.admin.etaNoteLabel}</p>
              {report.eta_text ? (
                <p className="mt-0.5 font-bold text-ink">
                  <span className="text-amber-strong">{dict.area.etaLabel}: </span>
                  {report.eta_text}
                </p>
              ) : null}
              {report.admin_note ? (
                <p className="mt-0.5 text-ink/80">
                  <span className="font-semibold text-amber-strong">{dict.admin.adminNoteShown}: </span>
                  {report.admin_note}
                </p>
              ) : null}
            </div>
          ) : null}
        </div>

        {/* Update form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
          className="min-w-0 space-y-3 rounded-2xl border border-line bg-paper/40 p-3.5"
        >
          <div>
            <label htmlFor={`status-${report.id}`} className="block text-xs font-bold text-ink">
              {dict.admin.statusLabel}
            </label>
            <select
              id={`status-${report.id}`}
              value={status}
              onChange={(e) => {
                setStatus(e.target.value as ReportStatus);
                setError(null);
                setSavedAt(null);
              }}
              className="field mt-1 text-sm"
            >
              {ALL_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {dict.statuses[s]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor={`eta-${report.id}`} className="block text-xs font-bold text-ink">
              {dict.admin.etaLabel}
            </label>
            <input
              id={`eta-${report.id}`}
              type="text"
              value={etaText}
              onChange={(e) => {
                setEtaText(e.target.value);
                setError(null);
                setSavedAt(null);
              }}
              maxLength={160}
              placeholder={dict.admin.etaPlaceholder}
              className="field mt-1 text-sm"
            />
            <p className="mt-1 text-[11px] leading-snug text-muted">{dict.admin.etaHint}</p>
          </div>

          <div>
            <label htmlFor={`note-${report.id}`} className="block text-xs font-bold text-ink">
              {dict.admin.adminNoteLabel}
            </label>
            <textarea
              id={`note-${report.id}`}
              value={adminNote}
              onChange={(e) => {
                setAdminNote(e.target.value);
                setError(null);
                setSavedAt(null);
              }}
              maxLength={280}
              rows={2}
              placeholder={dict.admin.adminNotePlaceholder}
              className="field mt-1 resize-y text-sm"
            />
            <p className="mt-1 text-end text-[11px] tabular-nums text-muted" dir="ltr">
              {adminNote.length}/280
            </p>
          </div>

          {error ? (
            <p role="alert" className="flex items-start gap-1.5 rounded-xl border border-danger/30 bg-danger-soft px-3 py-2 text-xs font-semibold text-danger">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {error}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={saving || !dirty}
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-teal px-4 text-sm font-bold text-white transition hover:bg-teal-dark disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                {dict.admin.saving}
              </>
            ) : (
              <>
                <Save className="h-4 w-4" aria-hidden="true" />
                {dict.admin.save}
              </>
            )}
          </button>

          {savedAt && !dirty && !error ? (
            <p role="status" className="flex items-center justify-center gap-1.5 text-xs font-semibold text-green">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              {dict.admin.saved}
            </p>
          ) : null}
        </form>
      </div>
    </li>
  );
}

type TankerUpdateResponse = {
  ok?: boolean;
  error?: string;
  queue?: TankerQueuePayload;
};

const TANKER_STATUS_PILL: Record<TankerStatus, string> = {
  queued: "border-teal/25 bg-teal-soft text-teal",
  dispatched: "border-amber/30 bg-amber-soft text-amber-strong",
  completed: "border-green/25 bg-green-soft text-green",
  cancelled: "border-line bg-paper text-muted",
};

function TankerAdminSection({
  tankers,
  onQueueChange,
}: {
  tankers: TankerQueuePayload;
  onQueueChange: (queue: TankerQueuePayload) => void;
}) {
  const { dict, lang } = useDict();
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);

  async function update(request: PublicTankerRequest, next: TankerStatus) {
    if (busyId) return;
    setBusyId(request.id);
    try {
      const res = await fetch(`/api/tankers/${request.id}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: next }),
      });
      const json = (await res.json().catch(() => null)) as TankerUpdateResponse | null;
      if (res.status === 401) {
        toast.error(dict.admin.loginUnauthorized);
        router.replace("/admin/login");
        router.refresh();
        return;
      }
      if (!res.ok || !json?.ok || !json.queue) {
        toast.error(
          json?.error === "tanker_invalid_status" || json?.error === "tanker_not_found"
            ? dict.errors.tanker_invalid_status
            : dict.tanker.admin.updateFailed,
        );
        return;
      }
      onQueueChange(json.queue);
      if (next === "dispatched") toast.success(dict.tanker.admin.dispatchedDone);
      else if (next === "completed") toast.success(dict.tanker.admin.completedDone);
      else toast.success(dict.tanker.admin.cancelledDone);
    } catch {
      toast.error(dict.errors.network);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="mt-6 rounded-3xl border border-line bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div className="flex items-start gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-soft text-teal">
            <Truck className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-lg font-extrabold tracking-tight text-ink">{dict.tanker.admin.heading}</h2>
            <p className="mt-0.5 text-xs leading-relaxed text-muted">{dict.tanker.admin.subheading}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <span className="rounded-full border border-teal/25 bg-teal-soft px-2.5 py-1 text-[11px] font-bold text-teal">
            {fmt(dict.tanker.countsQueued, { n: tankers.counts.queued })}
          </span>
          <span className="rounded-full border border-amber/30 bg-amber-soft px-2.5 py-1 text-[11px] font-bold text-amber-strong">
            {fmt(dict.tanker.countsDispatched, { n: tankers.counts.dispatched })}
          </span>
          <span className="rounded-full border border-green/25 bg-green-soft px-2.5 py-1 text-[11px] font-bold text-green">
            {fmt(dict.tanker.countsCompleted, { n: tankers.counts.completed })}
          </span>
        </div>
      </div>

      {tankers.queue.length === 0 ? (
        <p className="mt-4 rounded-2xl border border-dashed border-line bg-paper/50 px-4 py-5 text-sm text-muted">
          {dict.tanker.admin.empty}
        </p>
      ) : (
        <ul className="mt-4 space-y-2.5">
          {tankers.queue.map((r) => {
            const areaPrimary = lang === "ur" ? r.area_name_ur : r.area_name_en;
            const areaAlt = lang === "ur" ? r.area_name_en : r.area_name_ur;
            const busy = busyId === r.id;
            return (
              <li
                key={r.id}
                className="flex flex-col gap-3 rounded-2xl border border-line bg-paper/40 p-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-card text-sm font-extrabold text-ink ring-1 ring-line">
                    {r.status === "queued" && typeof r.position === "number"
                      ? fmt(dict.tanker.queuePosition, { n: r.position })
                      : "—"}
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="text-sm font-extrabold text-ink">{areaPrimary}</p>
                      <span className="text-xs text-muted" dir={lang === "ur" ? "ltr" : "rtl"}>
                        {areaAlt}
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[11px] font-bold ${TANKER_STATUS_PILL[r.status]}`}
                      >
                        {dict.tanker.status[r.status]}
                      </span>
                      {r.is_demo ? <DemoBadge /> : null}
                    </div>
                    {r.note ? (
                      <p className="mt-1 break-words text-xs leading-relaxed text-muted" dir="auto">
                        {r.note}
                      </p>
                    ) : null}
                    <p className="mt-1 text-[11px] text-muted">{shortAgo(r.created_at, lang)}</p>
                  </div>
                </div>

                {r.status === "queued" || r.status === "dispatched" ? (
                  <div className="flex shrink-0 flex-wrap gap-2">
                    {r.status === "queued" ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void update(r, "dispatched")}
                        className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-teal px-3.5 text-xs font-bold text-white transition hover:bg-teal-dark disabled:opacity-60"
                      >
                        {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <Truck className="h-3.5 w-3.5" aria-hidden="true" />}
                        {dict.tanker.admin.dispatch}
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void update(r, "completed")}
                        className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-green px-3.5 text-xs font-bold text-white transition hover:brightness-95 disabled:opacity-60"
                      >
                        {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />}
                        {dict.tanker.admin.complete}
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void update(r, "cancelled")}
                      className="inline-flex min-h-11 items-center justify-center rounded-xl border border-danger/30 bg-danger-soft px-3.5 text-xs font-bold text-danger transition hover:border-danger disabled:opacity-60"
                    >
                      {dict.tanker.admin.cancel}
                    </button>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
