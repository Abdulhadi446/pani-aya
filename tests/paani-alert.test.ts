import { describe, expect, it } from "vitest";
import { REPORT_TYPES, URGENCY_LEVELS, publicStatus } from "../src/lib/types";

describe("Paani Alert report helpers", () => {
  it("includes leak as a report type", () => {
    expect(REPORT_TYPES).toContain("leak");
    expect(REPORT_TYPES).toContain("flood");
  });

  it("maps internal workflow status to the three public map states", () => {
    expect(publicStatus("new")).toBe("new");
    expect(publicStatus("seen")).toBe("in_progress");
    expect(publicStatus("dispatched")).toBe("in_progress");
    expect(publicStatus("resolved")).toBe("fixed");
  });

  it("defines the four urgency levels", () => {
    expect([...URGENCY_LEVELS]).toEqual(["low", "medium", "high", "critical"]);
  });
});
