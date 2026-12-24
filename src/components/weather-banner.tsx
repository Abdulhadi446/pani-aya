import { CloudRain, CloudOff, Sun, Thermometer, Umbrella } from "lucide-react";
import { getDictionary, fmt } from "@/lib/dictionary";
import { formatKarachiDateTime } from "@/lib/dates";
import { getWeather } from "@/lib/server/weather";
import type { Lang } from "@/lib/types";

/** Server-rendered rain banner with cached Open-Meteo data and rule-based advice. */
export async function WeatherBanner({ lang }: { lang: Lang }) {
  const dict = getDictionary(lang);
  const weather = await getWeather();
  const level = weather.level;
  const advice = dict.weather.advice[level];

  const accent =
    level === "rain_likely"
      ? "border-flood/30 bg-flood-soft/70"
      : level === "rain_possible"
        ? "border-teal/25 bg-teal-soft/70"
        : level === "dry"
          ? "border-amber/25 bg-card"
          : "border-line bg-card";

  const Icon = level === "rain_likely" ? CloudRain : level === "rain_possible" ? Umbrella : level === "dry" ? Sun : CloudOff;

  return (
    <section
      aria-label={dict.weather.heading}
      aria-live="polite"
      className={`rounded-2xl border p-4 shadow-[0_1px_0_rgba(14,36,48,0.04)] sm:p-5 ${accent}`}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <span
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
              level === "rain_likely"
                ? "bg-flood text-white"
                : level === "rain_possible"
                  ? "bg-teal text-white"
                  : level === "dry"
                    ? "bg-amber-soft text-amber-strong"
                    : "bg-paper text-muted"
            }`}
          >
            <Icon className="h-6 w-6" aria-hidden="true" />
          </span>
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-muted">
              {dict.weather.heading} · {dict.weather.nextHours}
            </p>
            <p className="mt-1 text-base font-bold leading-snug text-ink sm:text-lg">{advice}</p>
            {level === "dry" ? <p className="mt-1 text-sm text-muted">{dict.weather.dryNote}</p> : null}
          </div>
        </div>

        {weather.available ? (
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-ink/80 sm:justify-end">
            {weather.temperature !== null ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-line bg-card px-2.5 py-1">
                <Thermometer className="h-3.5 w-3.5 text-amber-strong" aria-hidden="true" />
                {fmt(dict.weather.nowTemp, { temp: Math.round(weather.temperature) })}
              </span>
            ) : null}
            {weather.max_probability !== null ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-line bg-card px-2.5 py-1">
                <CloudRain className="h-3.5 w-3.5 text-flood" aria-hidden="true" />
                {fmt(dict.weather.maxChance, { p: Math.round(weather.max_probability) })}
              </span>
            ) : null}
            {weather.total_precip !== null ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-line bg-card px-2.5 py-1">
                <Umbrella className="h-3.5 w-3.5 text-teal" aria-hidden="true" />
                {fmt(dict.weather.expectedRain, { mm: weather.total_precip })}
              </span>
            ) : null}
          </div>
        ) : null}
      </div>
      <p className="mt-3 text-[11px] text-muted">
        {weather.available
          ? fmt(dict.weather.updated, { time: formatKarachiDateTime(weather.fetched_at, lang) })
          : dict.common.basedOnCommunity + " · " + dict.weather.unavailable}
      </p>
    </section>
  );
}

export function WeatherBannerSkeleton({ lang }: { lang: Lang }) {
  const dict = getDictionary(lang);
  return (
    <div className="rounded-2xl border border-line bg-card p-5" aria-busy="true" aria-live="polite">
      <p className="text-sm text-muted">{dict.common.loading}</p>
    </div>
  );
}
