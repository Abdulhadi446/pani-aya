import type { WeatherAdviceLevel } from "./types";

export type OpenMeteoResponse = {
  current?: {
    temperature_2m?: number | null;
    rain?: number | null;
  };
  hourly?: {
    time?: string[];
    precipitation_probability?: Array<number | null>;
    precipitation?: Array<number | null>;
  };
};

export type AdviceComputation = {
  level: WeatherAdviceLevel;
  maxProbability: number | null;
  totalPrecip: number | null;
  hoursConsidered: number;
};

/**
 * Rule-based advice for the next 6 hours from an Open-Meteo response.
 * `hourKey` is the current Karachi hour, e.g. 2026-12-24T15:00.
 * Open-Meteo with timezone=Asia/Karachi returns local ISO hour strings without offset.
 */
export function computeWeatherAdvice(data: unknown, hourKey: string): AdviceComputation {
  const parsed = data as OpenMeteoResponse | null;
  const times = parsed?.hourly?.time ?? [];
  const probs = parsed?.hourly?.precipitation_probability ?? [];
  const precs = parsed?.hourly?.precipitation ?? [];
  if (!times.length) {
    return { level: "unavailable", maxProbability: null, totalPrecip: null, hoursConsidered: 0 };
  }

  const startIdx = Math.max(
    0,
    times.findIndex((t) => t.slice(0, 13) >= hourKey.slice(0, 13)),
  );
  if (startIdx < 0 || startIdx >= times.length) {
    return { level: "unavailable", maxProbability: null, totalPrecip: null, hoursConsidered: 0 };
  }

  const slice = times.slice(startIdx, startIdx + 6);
  let maxProb: number | null = null;
  let totalPrecip: number | null = null;
  for (let i = startIdx; i < startIdx + slice.length; i++) {
    const p = probs[i];
    const mm = precs[i];
    if (typeof p === "number" && Number.isFinite(p)) {
      maxProb = maxProb === null ? p : Math.max(maxProb, p);
    }
    if (typeof mm === "number" && Number.isFinite(mm)) {
      totalPrecip = (totalPrecip ?? 0) + mm;
    }
  }

  if (maxProb === null && totalPrecip === null) {
    return { level: "unavailable", maxProbability: null, totalPrecip: null, hoursConsidered: 0 };
  }

  const prob = maxProb ?? 0;
  const precip = totalPrecip ?? 0;
  let level: WeatherAdviceLevel;
  if (prob >= 50 || precip >= 2) level = "rain_likely";
  else if (prob >= 20) level = "rain_possible";
  else level = "dry";

  return {
    level,
    maxProbability: maxProb,
    totalPrecip: totalPrecip === null ? null : Math.round(totalPrecip * 10) / 10,
    hoursConsidered: slice.length,
  };
}

export const OPEN_METEO_URL =
  "https://api.open-meteo.com/v1/forecast?latitude=24.8607&longitude=67.0011&hourly=precipitation_probability,precipitation&current=temperature_2m,rain&timezone=Asia%2FKarachi&forecast_days=2";
