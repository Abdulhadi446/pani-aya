import { describe, expect, it } from "vitest";
import { computeWeatherAdvice } from "../src/lib/weather";
import { haversineKm, nearestArea, roundCoord, AREA_SEEDS } from "../src/lib/areas";
import { karachiDate, karachiHourKey, shortAgo } from "../src/lib/dates";

const hourKey = "2026-12-24T15:00";
const make = (probs: number[], precs: number[], startHour = 12) => ({
  hourly: {
    time: probs.map((_, i) => `2026-12-24T${String(startHour + i).padStart(2, "0")}:00`),
    precipitation_probability: probs,
    precipitation: precs,
  },
});

describe("computeWeatherAdvice", () => {
  it("dry when probability < 20 and precipitation < 2mm", () => {
    const res = computeWeatherAdvice(make([0, 5, 10, 15, 12, 8, 0], [0, 0, 0, 0.1, 0, 0, 0]), hourKey);
    expect(res.level).toBe("dry");
    expect(res.maxProbability).toBe(15);
    expect(res.hoursConsidered).toBe(4);
  });

  it("rain_possible when max probability in next 6 hours is 20–49", () => {
    const res = computeWeatherAdvice(make([0, 10, 20, 30, 25, 20, 10], [0, 0, 0, 0.2, 0, 0, 0]), hourKey);
    expect(res.level).toBe("rain_possible");
    expect(res.maxProbability).toBe(30);
  });

  it("rain_likely when probability >= 50", () => {
    const res = computeWeatherAdvice(make([10, 20, 30, 40, 50, 60, 70], [0, 0, 0, 0, 0.5, 0, 0]), hourKey);
    expect(res.level).toBe("rain_likely");
    expect(res.maxProbability).toBe(70);
  });

  it("rain_likely when expected precipitation >= 2mm even with lower probability", () => {
    const res = computeWeatherAdvice(make([5, 10, 15, 20, 10, 5, 0], [0, 0, 0, 1.2, 0.8, 0, 0]), hourKey);
    expect(res.level).toBe("rain_likely");
    expect(res.totalPrecip).toBe(2);
  });

  it("ignores hours beyond the next 6 and before the current hour", () => {
    const res = computeWeatherAdvice(make([90, 90, 0, 0, 0, 0, 0, 95], [5, 5, 0, 0, 0, 0, 0, 5]), hourKey);
    // current hour 15:00 is index 3 of times starting 12:00 → next 6 are 15..20 (indices 3..8)
    expect(res.maxProbability).toBe(95); // index 8 is 20:00, included in 15..20
    expect(res.totalPrecip).toBe(5);
  });

  it("returns unavailable for missing or empty data", () => {
    expect(computeWeatherAdvice(null, hourKey).level).toBe("unavailable");
    expect(computeWeatherAdvice({}, hourKey).level).toBe("unavailable");
    expect(computeWeatherAdvice(make([], []), hourKey).level).toBe("unavailable");
  });
});

describe("area helpers", () => {
  it("haversine gives ~0 for the same point and reasonable Karachi distance", () => {
    expect(haversineKm(24.86, 67.0, 24.86, 67.0)).toBeCloseTo(0, 5);
    const d = haversineKm(24.813, 67.03, 24.8005, 67.048);
    expect(d).toBeGreaterThan(2);
    expect(d).toBeLessThan(4);
  });

  it("nearestArea picks the closest seeded area", () => {
    const res = nearestArea(24.8725, 66.9955, AREA_SEEDS);
    expect(res?.area.slug).toBe("lyari");
  });

  it("roundCoord rounds to 4 decimals and handles negatives", () => {
    expect(roundCoord(24.8607123)).toBe(24.8607);
    expect(roundCoord(-0.123456)).toBe(-0.1235);
  });
});

describe("Karachi date helpers", () => {
  it("computes Karachi date across UTC midnight correctly", () => {
    // 2026-12-24 20:00 UTC is 2026-12-25 01:00 in Karachi
    expect(karachiDate("2026-12-24T20:00:00Z")).toBe("2026-12-25");
    expect(karachiDate("2026-12-24T18:59:00Z")).toBe("2026-12-24");
  });

  it("karachiHourKey formats hour key", () => {
    expect(karachiHourKey(new Date("2026-12-24T10:30:00Z"))).toBe("2026-12-24T15:00");
  });

  it("shortAgo returns human strings in both languages", () => {
    const now = new Date("2026-12-24T12:00:00Z");
    expect(shortAgo("2026-12-24T11:30:00Z", "en", now)).toBe("30 min ago");
    expect(shortAgo("2026-12-24T02:00:00Z", "en", now)).toBe("10 hr ago");
    expect(shortAgo("2026-12-24T11:59:50Z", "ur", now)).toBe("ابھی");
  });
});
