import { formatInTimeZone } from "date-fns-tz";
import type { Lang } from "./types";

export const KARACHI_TZ = "Asia/Karachi";

/** Karachi calendar date (yyyy-MM-dd) for a given instant. */
export function karachiDate(date: Date | string = new Date()): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return formatInTimeZone(d, KARACHI_TZ, "yyyy-MM-dd");
}

/** Karachi hour key, e.g. 2026-12-24T15:00, used to pick upcoming forecast hours. */
export function karachiHourKey(date: Date = new Date()): string {
  return formatInTimeZone(date, KARACHI_TZ, "yyyy-MM-dd'T'HH:00");
}

/** Date-only arithmetic in UTC (Karachi has no DST). Input/output yyyy-MM-dd. */
export function addDateDays(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Inclusive list of the last n dates ending at `today`, oldest → newest. */
export function lastNDates(today: string, n: number): string[] {
  const out: string[] = [];
  for (let i = n - 1; i >= 0; i--) out.push(addDateDays(today, -i));
  return out;
}

/** Instant for a Karachi local time on a given date. Karachi is UTC+05:00 year-round. */
export function karachiLocalToDate(dateStr: string, hour = 12, minute = 0): Date {
  const hh = String(hour).padStart(2, "0");
  const mm = String(minute).padStart(2, "0");
  return new Date(`${dateStr}T${hh}:${mm}:00+05:00`);
}

/** Start of the Karachi day as an instant. */
export function startOfKarachiDay(date: Date = new Date()): Date {
  const d = karachiDate(date);
  return new Date(`${d}T00:00:00+05:00`);
}

export function endOfKarachiDay(date: Date = new Date()): Date {
  const d = karachiDate(date);
  return new Date(`${d}T23:59:59.999+05:00`);
}

/** Human friendly short date/time in Karachi, localized for EN or UR. */
export function formatKarachiDateTime(iso: string, lang: Lang): string {
  try {
    return new Intl.DateTimeFormat(lang === "ur" ? "ur-PK" : "en-PK", {
      timeZone: KARACHI_TZ,
      day: "numeric",
      month: "short",
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 16).replace("T", " ");
  }
}

export function formatKarachiDate(dateStr: string, lang: Lang): string {
  try {
    return new Intl.DateTimeFormat(lang === "ur" ? "ur-PK" : "en-PK", {
      timeZone: "UTC",
      day: "numeric",
      month: "short",
    }).format(new Date(`${dateStr}T12:00:00Z`));
  } catch {
    return dateStr;
  }
}

/** Compact "x min / x hr / x days ago" label using dictionary-free simple units. */
export function shortAgo(iso: string, lang: Lang, now: Date = new Date()): string {
  const diffMs = Math.max(0, now.getTime() - new Date(iso).getTime());
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return lang === "ur" ? "ابھی" : "just now";
  if (mins < 60) return lang === "ur" ? `${mins} منٹ پہلے` : `${mins} min ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return lang === "ur" ? `${hrs} گھنٹے پہلے` : `${hrs} hr ago`;
  const days = Math.floor(hrs / 24);
  return lang === "ur" ? `${days} دن پہلے` : days === 1 ? "1 day ago" : `${days} days ago`;
}
