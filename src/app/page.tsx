import { Suspense } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  CloudRain,
  Droplets,
  FileText,
  Map as MapIcon,
  MapPin,
  ShieldCheck,
  Truck,
  Users,
} from "lucide-react";
import { DayStrip, StreakDrops } from "@/components/day-strip";
import { DemoBadge, StreakPill } from "@/components/badges";
import { HomeStickyCta } from "@/components/home-sticky-cta";
import { WeatherBanner, WeatherBannerSkeleton } from "@/components/weather-banner";
import { areaName } from "@/lib/areas";
import { fmt, getDictionary } from "@/lib/dictionary";
import { lastNDates } from "@/lib/dates";
import { missedHeatWindow } from "@/lib/heatmap";
import { getAppStats, getAreasData } from "@/lib/server/areas";
import { getServerLang } from "@/lib/server/lang";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const lang = await getServerLang();
  const dict = getDictionary(lang);
  const [data, stats] = await Promise.all([getAreasData(), getAppStats()]);

  const top = data.summaries.find((a) => a.streak > 0) ?? data.summaries[0] ?? null;
  const topHeat = top
    ? missedHeatWindow(data.reports.filter((r) => r.area_slug === top.slug), data.today, 7)
    : null;
  const windowDates = lastNDates(data.today, 7);
  const topList = data.summaries.slice(0, 6);

  const streakLabel =
    stats.longest_streak === 1
      ? dict.home.statStreakValueOne
      : fmt(dict.home.statStreakValue, { n: stats.longest_streak });

  return (
    <div className="pb-28 lg:pb-0">
      {/* Swiss Civic Hero */}
      <section className="paper-grid border-b border-line">
        <div className="mx-auto grid max-w-6xl items-start gap-10 px-4 py-10 sm:px-6 md:py-16 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
          <div className="civic-enter">
            <p className="inline-flex items-center gap-2 rounded-sm border border-line-strong bg-paper px-3 py-1 text-xs font-bold uppercase tracking-wider text-navy">
              <span className="h-2 w-2 rounded-full bg-amber" aria-hidden="true" />
              {dict.home.eyebrow}
            </p>
            <h1 className="mt-5 text-4xl font-bold leading-[1.08] tracking-tight text-ink sm:text-5xl lg:text-[3.5rem]">
              {dict.home.title}
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-muted sm:text-lg">
              {dict.home.subtitle}
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <Link
                href="/report"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-md bg-teal px-6 text-base font-bold text-white transition-colors hover:bg-teal-dark"
              >
                <Droplets className="h-5 w-5" aria-hidden="true" />
                {dict.home.ctaReport}
                <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
              </Link>
              <Link
                href="/map"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-md border border-navy bg-card px-5 text-base font-bold text-navy transition-colors hover:bg-navy hover:text-white"
              >
                <MapIcon className="h-5 w-5" aria-hidden="true" />
                {dict.home.ctaMap}
              </Link>
              <Link
                href="/tanker"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-md border border-line-strong bg-paper px-5 text-base font-bold text-ink transition-colors hover:border-amber hover:bg-amber-soft"
              >
                <Truck className="h-5 w-5 text-amber-strong" aria-hidden="true" />
                {dict.home.ctaTanker}
              </Link>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3 text-xs font-bold text-muted">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-green" aria-hidden="true" />
                {dict.home.howSubheading}
              </span>
              <span className="text-line-strong" aria-hidden="true">|</span>
              <span className="inline-flex items-center gap-1.5 rounded-sm border border-dashed border-amber/50 bg-amber-soft/70 px-2.5 py-0.5 text-amber-strong">
                {dict.common.demoLong}
              </span>
            </div>

            <p className="mt-4 flex max-w-xl items-start gap-2 text-xs leading-relaxed text-muted">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-navy" aria-hidden="true" />
              {dict.home.independentNote}
            </p>
          </div>

          {/* Live situation monitor card */}
          <aside className="civic-enter overflow-hidden rounded-xl border border-line-strong bg-card">
            <div className="flex items-center justify-between gap-3 border-b border-line bg-navy px-5 py-3 text-white">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-200">
                {dict.common.basedOnCommunity}
              </span>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-amber-soft">
                <span className="h-2 w-2 rounded-full bg-amber" aria-hidden="true" />
                {dict.home.statLongestStreak}
              </span>
            </div>

            <div className="p-5 sm:p-6">
              {top && top.streak > 0 ? (
                <>
                  <div className="flex items-end justify-between gap-4">
                    <div className="min-w-0">
                      <Link
                        href={`/areas/${top.slug}`}
                        className="block truncate text-2xl font-bold tracking-tight text-ink underline-offset-4 hover:text-teal hover:underline sm:text-3xl"
                      >
                        {areaName(top, lang)}
                      </Link>
                      <p className="mt-0.5 text-sm text-muted">
                        {lang === "ur" ? top.name_en : top.name_ur}
                      </p>
                    </div>
                    <div className="shrink-0 text-end">
                      <p className="text-5xl font-bold leading-none tabular-nums text-amber-strong">
                        {top.streak}
                      </p>
                      <p className="mt-1 text-xs font-bold uppercase tracking-wider text-amber-strong">
                        {top.streak === 1 ? dict.common.day : dict.common.days}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                    <StreakDrops streak={top.streak} />
                    <StreakPill streak={top.streak} />
                  </div>

                  {topHeat ? (
                    <div className="mt-5 border-t border-line pt-4">
                      <DayStrip
                        window={windowDates}
                        byDay={topHeat.byDay}
                        lang={lang}
                        compact
                        label={dict.area.missed7Count.replace("{n}", String(topHeat.total))}
                      />
                    </div>
                  ) : null}

                  <Link
                    href={`/areas/${top.slug}`}
                    className="mt-5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-md bg-navy px-4 text-sm font-bold text-white transition-colors hover:bg-teal"
                  >
                    {dict.map.popupOpen}
                    <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
                  </Link>
                </>
              ) : (
                <div>
                  <p className="text-xl font-bold text-ink">{dict.home.statLongestStreakNone}</p>
                  <p className="mt-2 text-sm text-muted">{dict.home.ctaFinalBody}</p>
                  <Link
                    href="/report"
                    className="mt-5 inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-teal px-4 text-sm font-bold text-white"
                  >
                    {dict.home.ctaReport}
                    <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
                  </Link>
                </div>
              )}

              <ul className="mt-5 divide-y divide-line border-t border-line">
                {data.summaries
                  .filter((a) => a.slug !== top?.slug)
                  .slice(0, 3)
                  .map((a) => (
                    <li key={a.slug}>
                      <Link
                        href={`/areas/${a.slug}`}
                        className="flex min-h-11 items-center justify-between gap-3 py-2 text-sm transition-colors hover:bg-paper"
                      >
                        <span className="flex min-w-0 items-center gap-2 truncate font-bold text-ink">
                          <span className="truncate">{areaName(a, lang)}</span>
                          {a.is_demo ? <DemoBadge /> : null}
                        </span>
                        <StreakPill streak={a.streak} size="sm" />
                      </Link>
                    </li>
                  ))}
              </ul>
            </div>
          </aside>
        </div>
      </section>

      <div className="mx-auto max-w-6xl space-y-12 px-4 py-10 sm:px-6 md:py-14">
        {/* Rain banner */}
        <Suspense fallback={<WeatherBannerSkeleton lang={lang} />}>
          <WeatherBanner lang={lang} />
        </Suspense>

        {/* Live KPI bar */}
        <section aria-labelledby="stats-heading">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <h2 id="stats-heading" className="text-2xl font-bold tracking-tight text-ink">
              {dict.home.statsHeading}
            </h2>
            <span className="text-xs font-bold uppercase tracking-wider text-muted">
              {dict.common.basedOnCommunity}
            </span>
          </div>
          <div className="mt-4 grid overflow-hidden rounded-xl border border-line-strong bg-line sm:grid-cols-3 sm:gap-px">
            <div className="bg-card p-5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold uppercase tracking-wider text-muted">{dict.home.statReportsToday}</p>
                <FileText className="h-4 w-4 text-teal" aria-hidden="true" />
              </div>
              <p className="mt-3 text-4xl font-bold tabular-nums tracking-tight text-ink">{stats.reports_today}</p>
            </div>
            <div className="border-t border-line bg-card p-5 sm:border-t-0">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold uppercase tracking-wider text-muted">{dict.home.statAreasMissedToday}</p>
                <MapPin className="h-4 w-4 text-amber-strong" aria-hidden="true" />
              </div>
              <p className="mt-3 text-4xl font-bold tabular-nums tracking-tight text-ink">
                {stats.areas_missed_today}
              </p>
            </div>
            <div className="border-t border-line bg-card p-5 sm:border-t-0">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold uppercase tracking-wider text-muted">{dict.home.statLongestStreak}</p>
                <Droplets className="h-4 w-4 text-amber-strong" aria-hidden="true" />
              </div>
              {stats.longest_streak > 0 && stats.longest_streak_area ? (
                <div className="mt-3 flex flex-wrap items-baseline justify-between gap-2">
                  <p className="text-4xl font-bold tabular-nums tracking-tight text-ink">{streakLabel}</p>
                  <Link
                    href={`/areas/${stats.longest_streak_area.slug}`}
                    className="inline-flex min-h-8 items-center gap-1 text-sm font-bold text-amber-strong underline-offset-4 hover:underline"
                  >
                    {areaName(stats.longest_streak_area, lang)}
                    <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden="true" />
                  </Link>
                </div>
              ) : (
                <p className="mt-3 text-2xl font-bold text-ink">{dict.home.statLongestStreakNone}</p>
              )}
            </div>
          </div>
          <p className="mt-2.5 text-xs text-muted">{dict.common.demoLong}</p>
        </section>

        {/* How it works */}
        <section aria-labelledby="how-heading">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 id="how-heading" className="text-2xl font-bold tracking-tight text-ink">
                {dict.home.howHeading}
              </h2>
              <p className="mt-1 text-sm text-muted">{dict.home.howSubheading}</p>
            </div>
          </div>
          <ol className="mt-5 grid gap-4 md:grid-cols-3">
            {[
              { n: "01", title: dict.home.step1Title, body: dict.home.step1Body, Icon: MapPin, accent: "border-t-amber" },
              { n: "02", title: dict.home.step2Title, body: dict.home.step2Body, Icon: Users, accent: "border-t-teal" },
              { n: "03", title: dict.home.step3Title, body: dict.home.step3Body, Icon: FileText, accent: "border-t-green" },
            ].map(({ n, title, body, Icon, accent }) => (
              <li key={n} className={`rounded-lg border border-t-4 border-line bg-card p-5 ${accent}`}>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold tabular-nums tracking-widest text-muted">{n}</span>
                  <Icon className="h-5 w-5 text-navy" aria-hidden="true" />
                </div>
                <h3 className="mt-4 text-lg font-bold text-ink">{title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">{body}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* Top areas grid */}
        <section aria-labelledby="areas-heading">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 id="areas-heading" className="text-2xl font-bold tracking-tight text-ink">
                {dict.map.areasHeading}
              </h2>
              <p className="mt-1 text-sm text-muted">{dict.map.areasSubheading}</p>
            </div>
            <Link
              href="/map"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-md border border-line-strong bg-card px-4 text-sm font-bold text-navy transition-colors hover:border-navy hover:bg-navy-soft"
            >
              <MapIcon className="h-4 w-4" aria-hidden="true" />
              {dict.common.viewMap}
            </Link>
          </div>
          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {topList.map((a) => (
              <Link
                key={a.slug}
                href={`/areas/${a.slug}`}
                className="group flex min-h-24 flex-col justify-between gap-3 rounded-lg border border-line bg-card p-4 transition-colors hover:border-navy hover:bg-navy-soft/40"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-base font-bold text-ink group-hover:text-teal">
                      {areaName(a, lang)}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-muted">{lang === "ur" ? a.name_en : a.name_ur}</p>
                  </div>
                  {a.is_demo ? <DemoBadge /> : null}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2.5">
                  <StreakPill streak={a.streak} size="sm" />
                  <span className="text-xs font-bold tabular-nums text-muted">
                    {a.active_missed === 1
                      ? dict.map.activeMissedOne
                      : fmt(dict.map.activeMissed, { n: a.active_missed })}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* Streaks & seasonal split */}
        <section className="grid gap-4 lg:grid-cols-2">
          <div className="flex flex-col justify-between rounded-xl bg-navy p-6 text-white sm:p-8">
            <div>
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-md bg-white/10 ring-1 ring-white/15">
                <Droplets className="h-5 w-5 text-amber-soft" aria-hidden="true" />
              </span>
              <h2 className="mt-4 text-2xl font-bold tracking-tight">{dict.home.streakTeaserHeading}</h2>
              <p className="mt-2 max-w-md text-sm leading-relaxed text-slate-300">{dict.home.streakTeaserBody}</p>
            </div>
            <Link
              href="/map"
              className="mt-6 inline-flex min-h-11 w-fit items-center gap-2 rounded-md bg-white px-4 text-sm font-bold text-navy transition-colors hover:bg-amber-soft"
            >
              {dict.map.title}
              <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
            </Link>
          </div>

          <div className="rounded-xl border border-line-strong bg-card p-6 sm:p-8">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-md bg-flood-soft text-flood">
              <CloudRain className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 className="mt-4 text-2xl font-bold tracking-tight text-ink">{dict.home.seasonalHeading}</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">{dict.home.seasonalBody}</p>

          </div>
        </section>

        {/* Tanker teaser */}
        <section className="rounded-xl border border-line-strong bg-card p-6 sm:p-8">
          <div className="flex flex-col items-start justify-between gap-5 sm:flex-row sm:items-center">
            <div className="flex items-start gap-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-amber-soft text-amber-strong">
                <Truck className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-xl font-bold tracking-tight text-ink sm:text-2xl">
                  {dict.home.tankerTeaserHeading}
                </h2>
                <p className="mt-1 max-w-xl text-sm leading-relaxed text-muted">{dict.home.tankerTeaserBody}</p>
              </div>
            </div>
            <Link
              href="/tanker"
              className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-md bg-navy px-5 text-sm font-bold text-white transition-colors hover:bg-teal"
            >
              {dict.home.ctaTanker}
              <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
            </Link>
          </div>
        </section>

        {/* Final CTA banner */}
        <section className="rounded-xl border-s-4 border-s-amber border-y border-e border-y-amber/30 border-e-amber/30 bg-amber-soft/50 p-6 sm:p-8">
          <div className="flex flex-col items-start justify-between gap-5 md:flex-row md:items-center">
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-ink">{dict.home.ctaFinalHeading}</h2>
              <p className="mt-1.5 max-w-xl text-sm text-ink/80 sm:text-base">{dict.home.ctaFinalBody}</p>
            </div>
            <Link
              href="/report"
              className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-md bg-teal px-6 text-base font-bold text-white transition-colors hover:bg-teal-dark"
            >
              <Droplets className="h-5 w-5" aria-hidden="true" />
              {dict.home.ctaReport}
            </Link>
          </div>
        </section>
      </div>

      <HomeStickyCta />
    </div>
  );
}
