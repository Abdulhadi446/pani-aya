"use client";

import { formatKarachiDate } from "@/lib/dates";
import type { Lang } from "@/lib/types";

/**
 * 7-day community-report strip. Each cell shows a Karachi date and the number of
 * missed-water reports filed that day (0 = outline). Not official data.
 */
export function DayStrip({
  window: dates,
  byDay,
  lang,
  compact = false,
  label,
}: {
  window: string[];
  byDay: Record<string, number>;
  lang: Lang;
  compact?: boolean;
  label?: string;
}) {
  const max = Math.max(1, ...Object.values(byDay));
  return (
    <div>
      {label ? <p className="mb-2 text-xs font-medium text-muted">{label}</p> : null}
      <ol className={`grid grid-cols-7 ${compact ? "gap-1.5" : "gap-2"}`} dir="ltr">
        {dates.map((d) => {
          const count = byDay[d] ?? 0;
          const intensity = count > 0 ? 0.35 + 0.65 * (count / max) : 0;
          return (
            <li key={d} className="flex flex-col items-center gap-1 text-center">
              <span
                className={`flex w-full max-w-[46px] items-center justify-center rounded-lg font-extrabold tabular-nums ${
                  compact ? "h-8 text-xs" : "h-11 text-sm"
                } ${count > 0 ? "text-amber-strong ring-1 ring-amber/30" : "border border-dashed border-line bg-paper/60 text-muted/70"}`}
                style={
                  count > 0
                    ? { backgroundColor: `rgba(185, 106, 8, ${intensity * 0.42})` }
                    : undefined
                }
                aria-label={`${formatKarachiDate(d, lang)}: ${count}`}
              >
                {count > 0 ? count : "·"}
              </span>
              <span className="text-[10px] font-medium leading-none text-muted">
                {formatKarachiDate(d, lang)}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** Decorative fill-level droplets for a streak (caps at `max`). */
export function StreakDrops({ streak, max = 7 }: { streak: number; max?: number }) {
  const capped = Math.min(Math.max(streak, 0), max);
  return (
    <div className="flex items-center gap-1.5" aria-hidden="true">
      {Array.from({ length: max }).map((_, i) => (
        <span
          key={i}
          className={`h-3.5 w-2.5 rounded-[50%_50%_50%_50%/60%_60%_40%_40%] ${
            i < capped ? "bg-amber" : "bg-line"
          }`}
          style={{ transform: "rotate(180deg)" }}
        />
      ))}
    </div>
  );
}
