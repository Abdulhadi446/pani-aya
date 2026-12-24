import { Suspense } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  CloudRain,
  Droplet,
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
import { areaName, SEASONAL_HOTSPOTS } from "@/lib/areas";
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

  const streakLabel = stats.longest_streak === 1
    ? dict.home.statStreakValueOne
    : fmt(dict.home.statStreakValue, { n: stats.longest_streak });

  return (
    <div className="pb-28 lg:pb-0">
      {/* Hero */}
      <section className="paper-grid border-b border-line">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-10 sm:px-6 md:py-16 lg:grid-cols-[1.12fr_0.88fr]">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-teal/20 bg-teal-soft/80 px-3 py-1 text-xs font-bold text-teal">
              <span className="h-1.5 w-1.5 rounded-full bg-teal" aria-hidden="true" />
              {dict.home.eyebrow}
            </p>
            <h1 className="mt-5 text-4xl font-extrabold leading-[1.08] tracking-tight text-ink sm:text-5xl lg:text-[3.4rem]">
              {dict.home.title}
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-muted sm:text-lg">{dict.home.subtitle}</p>

            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/report"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-teal px-6 text-base font-bold text-white shadow-sm transition hover:bg-teal-dark"
              >
                <Droplets className="h-5 w-5" aria-hidden="true" />
                {dict.home.ctaReport}
                <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
              </Link>
              <Link
                href="/map"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-ink/15 bg-card px-6 text-base font-bold text-ink transition hover:border-teal hover:text-teal"
              >
                <MapIcon className="h-5 w-5" aria-hidden="true" />
                {dict.home.ctaMap}
              </Link>
              <Link
                href="/tanker"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-amber/35 bg-amber-soft px-6 text-base font-bold text-amber-strong transition hover:border-amber"
              >
                <Truck className="h-5 w-5" aria-hidden="true" />
                {dict.home.ctaTanker}
              </Link>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-2 text-xs font-semibold text-ink/75">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-card px-3 py-1">
                <CheckCircle2 className="h-3.5 w-3.5 text-green" aria-hidden="true" />
                {dict.home.howSubheading}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-amber/40 bg-amber-soft/60 px-3 py-1 text-amber-strong">
                {dict.common.demoLong}
              </span>
            </div>

            <p className="mt-5 flex max-w-xl items-start gap-2 text-xs leading-relaxed text-muted">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-teal" aria-hidden="true" />
              {dict.home.independentNote}
            </p>
          </div>

          {/* Signature streak snapshot */}
          <div className="relative">
            <div className="relative overflow-hidden rounded-3xl border border-line bg-card p-5 shadow-[0_18px_50px_-24px_rgba(14,36,48,0.35)] sm:p-6">
              <div
                className="pointer-events-none absolute -end-10 -top-12 h-40 w-40 rounded-full bg-amber-soft blur-2xl"
                aria-hidden="true"
              />
              <div className="relative">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs font-bold uppercase tracking-wide text-muted">{dict.common.basedOnCommunity}</p>
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-amber-soft text-amber-strong">
                    <Droplet className="h-5 w-5 fill-amber text-amber" aria-hidden="true" />
                  </span>
                </div>

                {top && top.streak > 0 ? (
                  <>
                    <p className="mt-3 text-sm font-bold text-ink">{dict.home.statLongestStreak}</p>
                    <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
                      <div>
                        <Link
                          href={`/areas/${top.slug}`}
                          className="text-2xl font-extrabold tracking-tight text-ink underline-offset-4 hover:text-teal hover:underline sm:text-3xl"
                        >
                          {areaName(top, lang)}
                        </Link>
                        <p className="mt-1 text-xs text-muted">
                          {lang === "ur" ? top.name_en : top.name_ur}
                        </p>
                      </div>
                      <div className="text-end">
                        <p className="text-4xl font-extrabold leading-none text-amber-strong sm:text-5xl">
                          {top.streak}
                        </p>
                        <p className="mt-1 text-xs font-bold text-amber-strong">
                          {top.streak === 1 ? dict.common.day : dict.common.days}
                        </p>
                      </div>
                    </div>
                    <div className="mt-4 flex items-center justify-between gap-3">
                      <StreakDrops streak={top.streak} />
                      <StreakPill streak={top.streak} />
                    </div>
                    {topHeat ? (
                      <div className="mt-5 border-t border-line/80 pt-4">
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
                      className="mt-5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-ink px-4 text-sm font-bold text-white transition hover:bg-teal"
                    >
                      {dict.map.popupOpen}
                      <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
                    </Link>
                  </>
                ) : (
                  <div className="mt-4">
                    <p className="text-xl font-extrabold text-ink">{dict.home.statLongestStreakNone}</p>
                    <p className="mt-2 text-sm text-muted">{dict.home.ctaFinalBody}</p>
                    <Link
                      href="/report"
                      className="mt-5 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-teal px-4 text-sm font-bold text-white"
                    >
                      {dict.home.ctaReport}
                      <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
                    </Link>
                  </div>
                )}

                <ul className="mt-5 space-y-2 border-t border-line/80 pt-4">
                  {data.summaries
                    .filter((a) => a.slug !== top?.slug)
                    .slice(0, 3)
                    .map((a) => (
                      <li key={a.slug}>
                        <Link
                          href={`/areas/${a.slug}`}
                          className="flex min-h-10 items-center justify-between gap-3 rounded-lg px-1 text-sm transition hover:bg-paper"
                        >
                          <span className="flex min-w-0 items-center gap-1.5 truncate font-semibold text-ink">
                            {areaName(a, lang)}
                            {a.is_demo ? <DemoBadge /> : null}
                          </span>
                          <StreakPill streak={a.streak} size="sm" />
                        </Link>
                      </li>
                    ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-6xl space-y-14 px-4 py-10 sm:px-6 md:py-14">
        {/* Rain banner */}
        <Suspense fallback={<WeatherBannerSkeleton lang={lang} />}>
          <WeatherBanner lang={lang} />
        </Suspense>

        {/* Live stats */}
        <section aria-labelledby="stats-heading">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <h2 id="stats-heading" className="text-2xl font-extrabold tracking-tight sm:text-3xl">
              {dict.home.statsHeading}
            </h2>
            <span className="text-xs font-medium text-muted">{dict.common.basedOnCommunity}</span>
          </div>
          <div className="mt-5 grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-line bg-card p-5 shadow-[0_1px_0_rgba(14,36,48,0.04)]">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-muted">{dict.home.statReportsToday}</p>
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-soft text-teal">
                  <FileText className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>
              <p className="mt-3 text-4xl font-extrabold tracking-tight text-ink">{stats.reports_today}</p>
            </div>
            <div className="rounded-2xl border border-line bg-card p-5 shadow-[0_1px_0_rgba(14,36,48,0.04)]">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-muted">{dict.home.statAreasMissedToday}</p>
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-soft text-amber-strong">
                  <MapPin className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>
              <p className="mt-3 text-4xl font-extrabold tracking-tight text-ink">{stats.areas_missed_today}</p>
            </div>
            <div className="rounded-2xl border border-line bg-card p-5 shadow-[0_1px_0_rgba(14,36,48,0.04)]">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold text-muted">{dict.home.statLongestStreak}</p>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-soft text-amber-strong">
                  <Droplets className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>
              {stats.longest_streak > 0 && stats.longest_streak_area ? (
                <>
                  <p className="mt-3 text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
                    {streakLabel}
                  </p>
                  <Link
                    href={`/areas/${stats.longest_streak_area.slug}`}
                    className="mt-1 inline-flex min-h-8 items-center gap-1 text-sm font-bold text-amber-strong underline-offset-4 hover:underline"
                  >
                    {areaName(stats.longest_streak_area, lang)}
                    <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden="true" />
                  </Link>
                </>
              ) : (
                <p className="mt-3 text-2xl font-extrabold tracking-tight text-ink">{dict.home.statLongestStreakNone}</p>
              )}
            </div>
          </div>
          <p className="mt-3 text-xs text-muted">{dict.common.demoLong}</p>
        </section>

        {/* How it works */}
        <section aria-labelledby="how-heading">
          <div className="max-w-2xl">
            <h2 id="how-heading" className="text-2xl font-extrabold tracking-tight sm:text-3xl">
              {dict.home.howHeading}
            </h2>
            <p className="mt-2 text-muted">{dict.home.howSubheading}</p>
          </div>
          <ol className="mt-6 grid gap-4 md:grid-cols-3">
            {[
              { n: "1", title: dict.home.step1Title, body: dict.home.step1Body, Icon: MapPin, tone: "bg-amber-soft text-amber-strong" },
              { n: "2", title: dict.home.step2Title, body: dict.home.step2Body, Icon: Users, tone: "bg-teal-soft text-teal" },
              { n: "3", title: dict.home.step3Title, body: dict.home.step3Body, Icon: FileText, tone: "bg-green-soft text-green" },
            ].map(({ n, title, body, Icon, tone }) => (
              <li key={n} className="relative rounded-2xl border border-line bg-card p-5">
                <div className="flex items-center justify-between">
                  <span className={`flex h-11 w-11 items-center justify-center rounded-xl ${tone}`}>
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="text-4xl font-extrabold leading-none text-line" aria-hidden="true">
                    {n}
                  </span>
                </div>
                <h3 className="mt-4 text-lg font-extrabold text-ink">{title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">{body}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* Top areas */}
        <section aria-labelledby="areas-heading">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 id="areas-heading" className="text-2xl font-extrabold tracking-tight sm:text-3xl">
                {dict.map.areasHeading}
              </h2>
              <p className="mt-1 text-sm text-muted">{dict.map.areasSubheading}</p>
            </div>
            <Link
              href="/map"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-line bg-card px-4 text-sm font-bold text-teal transition hover:border-teal"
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
                className="group flex min-h-24 flex-col justify-between gap-3 rounded-2xl border border-line bg-card p-4 transition hover:-translate-y-0.5 hover:border-teal/50 hover:shadow-md"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-base font-extrabold text-ink group-hover:text-teal">
                      {areaName(a, lang)}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-muted">{lang === "ur" ? a.name_en : a.name_ur}</p>
                  </div>
                  {a.is_demo ? <DemoBadge /> : null}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <StreakPill streak={a.streak} size="sm" />
                  <span className="text-xs font-semibold text-muted">
                    {a.active_missed === 1
                      ? dict.map.activeMissedOne
                      : fmt(dict.map.activeMissed, { n: a.active_missed })}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* Streak + seasonal */}
        <section className="grid gap-4 lg:grid-cols-2">
          <div className="relative overflow-hidden rounded-3xl bg-teal p-6 text-white sm:p-8">
            <div className="pointer-events-none absolute -end-16 -bottom-20 h-56 w-56 rounded-full border-[18px] border-white/10" aria-hidden="true" />
            <div className="pointer-events-none absolute -end-8 -bottom-12 h-36 w-36 rounded-full border-[14px] border-white/10" aria-hidden="true" />
            <div className="relative">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/15">
                <Droplets className="h-5 w-5" aria-hidden="true" />
              </span>
              <h2 className="mt-4 text-2xl font-extrabold tracking-tight">{dict.home.streakTeaserHeading}</h2>
              <p className="mt-2 max-w-md text-sm leading-relaxed text-white/85">{dict.home.streakTeaserBody}</p>
              <Link
                href="/map"
                className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-4 text-sm font-bold text-teal transition hover:bg-amber-soft"
              >
                {dict.map.title}
                <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className="rounded-3xl border border-line bg-card p-6 sm:p-8">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-flood-soft text-flood">
              <CloudRain className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 className="mt-4 text-2xl font-extrabold tracking-tight">{dict.home.seasonalHeading}</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">{dict.home.seasonalBody}</p>
            <ul className="mt-4 flex flex-wrap gap-2">
              {SEASONAL_HOTSPOTS.map((h) => (
                <li
                  key={h.id}
                  className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-flood/40 bg-flood-soft/60 px-3 py-1 text-xs font-bold text-flood"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-flood" aria-hidden="true" />
                  {lang === "ur" ? h.name_ur : h.name_en}
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Tanker teaser */}
        <section className="rounded-3xl border border-line bg-card p-6 sm:p-8">
          <div className="flex flex-col items-start justify-between gap-5 sm:flex-row sm:items-center">
            <div className="flex items-start gap-4">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-soft text-amber-strong">
                <Truck className="h-6 w-6" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-2xl font-extrabold tracking-tight text-ink">{dict.home.tankerTeaserHeading}</h2>
                <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-muted">{dict.home.tankerTeaserBody}</p>
              </div>
            </div>
            <Link
              href="/tanker"
              className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-ink px-5 text-sm font-bold text-white transition hover:bg-teal"
            >
              {dict.home.ctaTanker}
              <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
            </Link>
          </div>
        </section>

        {/* Final CTA */}
        <section className="rounded-3xl border border-amber/25 bg-amber-soft/60 p-6 sm:p-8">
          <div className="flex flex-col items-start justify-between gap-5 md:flex-row md:items-center">
            <div>
              <h2 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">{dict.home.ctaFinalHeading}</h2>
              <p className="mt-2 max-w-xl text-sm text-ink/75 sm:text-base">{dict.home.ctaFinalBody}</p>
            </div>
            <Link
              href="/report"
              className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-teal px-6 text-base font-bold text-white shadow-sm transition hover:bg-teal-dark"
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
