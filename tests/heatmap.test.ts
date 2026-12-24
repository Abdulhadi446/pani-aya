import { describe, expect, it } from "vitest";
import { countMissedLastDays, missedHeatWindow } from "../src/lib/heatmap";

const today = "2026-12-24";

describe("missedHeatWindow", () => {
  it("counts missed_water reports per day in the last 7 Karachi days", () => {
    const reports = [
      { report_date: "2026-12-18", type: "missed_water" as const },
      { report_date: "2026-12-23", type: "missed_water" as const },
      { report_date: "2026-12-23", type: "missed_water" as const },
      { report_date: "2026-12-24", type: "missed_water" as const },
      { report_date: "2026-12-24", type: "got_water" as const },
      { report_date: "2026-12-24", type: "flood" as const },
      { report_date: "2026-12-17", type: "missed_water" as const }, // outside window
    ];
    const heat = missedHeatWindow(reports, today);
    expect(heat.window).toHaveLength(7);
    expect(heat.window[0]).toBe("2026-12-18");
    expect(heat.window[6]).toBe("2026-12-24");
    expect(heat.byDay["2026-12-23"]).toBe(2);
    expect(heat.byDay["2026-12-24"]).toBe(1);
    expect(heat.total).toBe(4);
  });

  it("includes resolved missed-water reports (it is a report count)", () => {
    const reports = [{ report_date: "2026-12-22", type: "missed_water" as const }];
    expect(countMissedLastDays(reports, today)).toBe(1);
  });

  it("returns zeros for no reports", () => {
    const heat = missedHeatWindow([], today);
    expect(heat.total).toBe(0);
    expect(Object.values(heat.byDay).every((v) => v === 0)).toBe(true);
  });
});
