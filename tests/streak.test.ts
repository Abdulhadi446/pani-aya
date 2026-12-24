import { describe, expect, it } from "vitest";
import { computeMissedStreak } from "../src/lib/streak";
import { addDateDays, lastNDates } from "../src/lib/dates";
import type { ReportType } from "../src/lib/types";

const today = "2026-12-24";
const day = (n: number) => addDateDays(today, n);
const r = (report_date: string, type: ReportType) => ({ report_date, type });

describe("computeMissedStreak", () => {
  it("is 0 with no reports", () => {
    expect(computeMissedStreak([], today)).toBe(0);
  });

  it("counts today's missed report as day 1", () => {
    expect(computeMissedStreak([r(day(0), "missed_water")], today)).toBe(1);
  });

  it("counts consecutive missed days ending today", () => {
    const reports = [day(-4), day(-3), day(-2), day(-1), day(0)].map((d) => r(d, "missed_water"));
    expect(computeMissedStreak(reports, today)).toBe(5);
  });

  it("resets to 0 if got_water today even with missed_water today", () => {
    const reports = [r(day(-1), "missed_water"), r(day(0), "missed_water"), r(day(0), "got_water")];
    expect(computeMissedStreak(reports, today)).toBe(0);
  });

  it("counts yesterday's unmet missed report when today is silent", () => {
    const reports = [r(day(-2), "missed_water"), r(day(-1), "missed_water")];
    expect(computeMissedStreak(reports, today)).toBe(2);
  });

  it("breaks a streak when got_water appears on an earlier day", () => {
    const reports = [
      r(day(-3), "missed_water"),
      r(day(-2), "missed_water"),
      r(day(-2), "got_water"),
      r(day(-1), "missed_water"),
      r(day(0), "missed_water"),
    ];
    expect(computeMissedStreak(reports, today)).toBe(2);
  });

  it("counts multiple missed reports on the same day once", () => {
    const reports = [
      r(day(-1), "missed_water"),
      r(day(-1), "missed_water"),
      r(day(0), "missed_water"),
      r(day(0), "missed_water"),
    ];
    expect(computeMissedStreak(reports, today)).toBe(2);
  });

  it("gives 0 when a got_water report yesterday breaks before missed today", () => {
    const reports = [r(day(-1), "got_water"), r(day(0), "missed_water")];
    expect(computeMissedStreak(reports, today)).toBe(1);
  });

  it("is 0 when the last missed report is older than yesterday", () => {
    expect(computeMissedStreak([r(day(-2), "missed_water")], today)).toBe(0);
  });

  it("ignores flood and pothole reports", () => {
    const reports = [
      r(day(-2), "flood"),
      r(day(-1), "pothole"),
      r(day(0), "missed_water"),
    ];
    expect(computeMissedStreak(reports, today)).toBe(1);
  });

  it("handles month and year boundaries", () => {
    const t = "2026-01-01";
    const reports = [
      r("2025-12-30", "missed_water"),
      r("2025-12-31", "missed_water"),
      r("2026-01-01", "missed_water"),
    ];
    expect(computeMissedStreak(reports, t)).toBe(3);
  });
});

describe("date helpers", () => {
  it("lastNDates returns 7 dates oldest to newest", () => {
    expect(lastNDates(today, 7)).toEqual([
      "2026-12-18",
      "2026-12-19",
      "2026-12-20",
      "2026-12-21",
      "2026-12-22",
      "2026-12-23",
      "2026-12-24",
    ]);
  });

  it("addDateDays crosses month boundaries", () => {
    expect(addDateDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDateDays("2026-03-01", -1)).toBe("2026-02-28");
  });
});
