import { addDateDays } from "./dates";
import type { ReportType } from "./types";

export type StreakInput = {
  type: ReportType;
  report_date: string;
};

/**
 * Current missed-water streak for an area, as of `today` (Karachi yyyy-MM-dd).
 *
 * Rules (authoritative — see DATA_MODEL.md):
 * 1. If today has any got_water report → 0.
 * 2. Otherwise start today if today has ≥1 missed_water, else start yesterday.
 * 3. Walk backwards while each day has ≥1 missed_water AND no got_water.
 * 4. Multiple reports on one day count once; resolved status does not break a streak.
 */
export function computeMissedStreak(reports: StreakInput[], today: string): number {
  const days = new Map<string, { missed: boolean; got: boolean }>();
  for (const r of reports) {
    if (r.type !== "missed_water" && r.type !== "got_water") continue;
    const entry = days.get(r.report_date) ?? { missed: false, got: false };
    if (r.type === "missed_water") entry.missed = true;
    if (r.type === "got_water") entry.got = true;
    days.set(r.report_date, entry);
  }

  const todayFlags = days.get(today);
  if (todayFlags?.got) return 0;

  let cursor = todayFlags?.missed ? today : addDateDays(today, -1);
  let streak = 0;

  // Safety bound: no report can be counted more than 366 days back.
  for (let i = 0; i < 366; i++) {
    const flags = days.get(cursor);
    if (!flags || !flags.missed || flags.got) break;
    streak += 1;
    cursor = addDateDays(cursor, -1);
  }
  return streak;
}

export function hasReportToday(reports: StreakInput[], today: string, type: ReportType): boolean {
  return reports.some((r) => r.report_date === today && r.type === type);
}

export function groupReportsByDate(reports: StreakInput[]): Map<string, StreakInput[]> {
  const map = new Map<string, StreakInput[]>();
  for (const r of reports) {
    const arr = map.get(r.report_date) ?? [];
    arr.push(r);
    map.set(r.report_date, arr);
  }
  return map;
}
