import { lastNDates } from "./dates";
import type { StreakInput } from "./streak";

export type HeatWindow = {
  window: string[];
  byDay: Record<string, number>;
  total: number;
};

/**
 * 7-day missed-water heatmap for one area: counts missed_water reports per
 * Karachi calendar day in the window ending `today` (today-6 … today).
 * Includes resolved reports: it is a record of missed water reports, not
 * current status. UI must label it "based on community reports".
 */
export function missedHeatWindow(
  reports: StreakInput[],
  today: string,
  days = 7,
): HeatWindow {
  const window = lastNDates(today, days);
  const allowed = new Set(window);
  const byDay: Record<string, number> = {};
  for (const d of window) byDay[d] = 0;
  let total = 0;
  for (const r of reports) {
    if (r.type !== "missed_water") continue;
    if (!allowed.has(r.report_date)) continue;
    byDay[r.report_date] += 1;
    total += 1;
  }
  return { window, byDay, total };
}

/** Count missed_water reports in the last `days` Karachi dates ending today. */
export function countMissedLastDays(reports: StreakInput[], today: string, days = 7): number {
  return missedHeatWindow(reports, today, days).total;
}
