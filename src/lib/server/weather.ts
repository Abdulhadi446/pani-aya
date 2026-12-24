import "server-only";
import { karachiHourKey } from "@/lib/dates";
import { computeWeatherAdvice, OPEN_METEO_URL, type OpenMeteoResponse } from "@/lib/weather";
import type { WeatherInfo } from "@/lib/types";

function unavailable(): WeatherInfo {
  return {
    available: false,
    temperature: null,
    rain_now: null,
    max_probability: null,
    total_precip: null,
    level: "unavailable",
    fetched_at: new Date().toISOString(),
  };
}

/** Server-side Open-Meteo fetch with ~10 minute Next data cache and graceful failure. */
export async function getWeather(): Promise<WeatherInfo> {
  try {
    const res = await fetch(OPEN_METEO_URL, {
      next: { revalidate: 600 },
      signal: AbortSignal.timeout(6000),
      headers: { Accept: "application/json" },
    });
    if (!res.ok) return unavailable();
    const data = (await res.json()) as OpenMeteoResponse;
    const advice = computeWeatherAdvice(data, karachiHourKey());
    return {
      available: advice.level !== "unavailable",
      temperature: typeof data.current?.temperature_2m === "number" ? data.current.temperature_2m : null,
      rain_now: typeof data.current?.rain === "number" ? data.current.rain : null,
      max_probability: advice.maxProbability,
      total_precip: advice.totalPrecip,
      level: advice.level,
      fetched_at: new Date().toISOString(),
    };
  } catch {
    return unavailable();
  }
}
