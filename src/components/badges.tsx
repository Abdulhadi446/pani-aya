"use client";

import {
  CheckCircle2,
  CloudRain,
  Construction,
  Droplet,
  DropletOff,
  Eye,
  Send,
  Sparkles,
  Timer,
  Wrench,
} from "lucide-react";
import { useDict } from "@/components/dictionary-provider";
import type { PublicStatus, ReportStatus, ReportType, UrgencyLevel } from "@/lib/types";
import { publicStatus } from "@/lib/types";

const TYPE_STYLES: Record<ReportType, string> = {
  leak: "border-teal/25 bg-teal-soft text-teal",
  missed_water: "border-amber/25 bg-amber-soft text-amber-strong",
  got_water: "border-green/25 bg-green-soft text-green",
  flood: "border-flood/25 bg-flood-soft text-flood",
  pothole: "border-brown/25 bg-brown-soft text-brown",
};

export function TypeIcon({ type, className = "h-4 w-4" }: { type: ReportType; className?: string }) {
  if (type === "leak") return <Wrench className={className} aria-hidden="true" />;
  if (type === "missed_water") return <DropletOff className={className} aria-hidden="true" />;
  if (type === "got_water") return <Droplet className={className} aria-hidden="true" />;
  if (type === "flood") return <CloudRain className={className} aria-hidden="true" />;
  return <Construction className={className} aria-hidden="true" />;
}

export function TypeBadge({ type, className = "" }: { type: ReportType; className?: string }) {
  const { dict } = useDict();
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-bold ${TYPE_STYLES[type]} ${className}`}
    >
      <TypeIcon type={type} className="h-3.5 w-3.5" />
      {dict.typeShort[type]}
    </span>
  );
}

const STATUS_STYLES: Record<ReportStatus, string> = {
  new: "border-ink/15 bg-ink/5 text-ink",
  seen: "border-teal/25 bg-teal-soft text-teal",
  dispatched: "border-amber/25 bg-amber-soft text-amber-strong",
  resolved: "border-green/25 bg-green-soft text-green",
};

export function StatusIcon({ status, className = "h-3.5 w-3.5" }: { status: ReportStatus; className?: string }) {
  if (status === "new") return <Sparkles className={className} aria-hidden="true" />;
  if (status === "seen") return <Eye className={className} aria-hidden="true" />;
  if (status === "dispatched") return <Send className={className} aria-hidden="true" />;
  return <CheckCircle2 className={className} aria-hidden="true" />;
}

export function StatusBadge({ status, className = "" }: { status: ReportStatus; className?: string }) {
  const { dict } = useDict();
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-bold ${STATUS_STYLES[status]} ${className}`}
    >
      <StatusIcon status={status} />
      {dict.statuses[status]}
    </span>
  );
}

const PUBLIC_STATUS_STYLES: Record<PublicStatus, string> = {
  new: "border-flood/25 bg-flood-soft text-flood",
  in_progress: "border-amber/25 bg-amber-soft text-amber-strong",
  fixed: "border-green/25 bg-green-soft text-green",
};

/** Public three-state map status: new, in progress or fixed. */
export function PublicStatusBadge({ status, className = "" }: { status: ReportStatus; className?: string }) {
  const { dict } = useDict();
  const pub = publicStatus(status);
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-bold ${PUBLIC_STATUS_STYLES[pub]} ${className}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
      {dict.publicStatus[pub]}
    </span>
  );
}

const URGENCY_STYLES: Record<UrgencyLevel, string> = {
  low: "border-line bg-paper text-muted",
  medium: "border-amber/25 bg-amber-soft text-amber-strong",
  high: "border-brown/30 bg-brown-soft text-brown",
  critical: "border-danger/30 bg-danger-soft text-danger",
};

export function UrgencyBadge({
  urgency,
  showLabel = false,
  className = "",
}: {
  urgency: UrgencyLevel;
  showLabel?: boolean;
  className?: string;
}) {
  const { dict } = useDict();
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-bold ${URGENCY_STYLES[urgency]} ${className}`}
    >
      <Timer className="h-3.5 w-3.5" aria-hidden="true" />
      {showLabel ? `${dict.urgency.label}: ` : ""}
      {dict.urgency[urgency]}
    </span>
  );
}

export function DemoBadge({ className = "" }: { className?: string }) {
  const { dict } = useDict();
  return (
    <span
      className={`inline-flex items-center rounded-full border border-dashed border-muted/50 bg-paper px-2 py-0.5 text-[11px] font-bold text-muted ${className}`}
    >
      {dict.common.demo}
    </span>
  );
}

/** Signature day-streak pill: amber for active missed-water streaks. */
export function StreakPill({
  streak,
  zeroLabel,
  size = "md",
  className = "",
}: {
  streak: number;
  zeroLabel?: string;
  size?: "sm" | "md";
  className?: string;
}) {
  const { dict, rtl } = useDict();
  if (streak <= 0) {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-full border border-line bg-paper px-2.5 ${
          size === "sm" ? "py-0.5 text-[11px]" : "py-1 text-xs"
        } font-semibold text-muted ${className}`}
      >
        <span className="h-1.5 w-1.5 rounded-full bg-muted/50" aria-hidden="true" />
        {zeroLabel ?? dict.map.streakPillNone}
      </span>
    );
  }
  const label =
    streak === 1
      ? dict.map.streakPillOne
      : String(dict.map.streakPill).replace("{n}", String(streak));
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border border-amber/30 bg-amber-soft px-2.5 ${
        size === "sm" ? "py-0.5 text-[11px]" : "py-1 text-xs"
      } font-extrabold text-amber-strong ${className}`}
    >
      <Droplet className="h-3.5 w-3.5 fill-amber text-amber" aria-hidden="true" />
      <span className={rtl ? "font-urdu" : ""}>{label}</span>
    </span>
  );
}

/** Emphasised admin update / ETA callout. */
export function EtaCallout({ eta, note, className = "" }: { eta: string | null; note?: string | null; className?: string }) {
  const { dict } = useDict();
  if (!eta && !note) return null;
  return (
    <div className={`flex items-start gap-3 rounded-2xl border border-amber/30 bg-amber-soft/70 px-4 py-3 ${className}`}>
      <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-card text-amber-strong shadow-sm">
        <Timer className="h-5 w-5" aria-hidden="true" />
      </span>
      <div className="min-w-0 text-sm leading-relaxed">
        <p className="text-xs font-bold uppercase tracking-wide text-amber-strong">{dict.area.etaHeading}</p>
        {eta ? (
          <p className="mt-0.5 font-bold text-ink">
            <span className="text-amber-strong">{dict.area.etaLabel}: </span>
            {eta}
          </p>
        ) : null}
        {note ? (
          <p className="mt-0.5 text-ink/80">
            <span className="font-semibold text-amber-strong">{dict.area.adminNoteLabel}: </span>
            {note}
          </p>
        ) : null}
      </div>
    </div>
  );
}
