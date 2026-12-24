import type { Metadata } from "next";
import { ReportForm } from "@/components/report/report-form";
import { getDictionary } from "@/lib/dictionary";
import { getAllAreas } from "@/lib/server/areas";
import { getServerLang } from "@/lib/server/lang";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getServerLang();
  const dict = getDictionary(lang);
  return { title: `${dict.report.title} — ${dict.meta.appName}`, description: dict.report.subtitle };
}

export default async function ReportPage({
  searchParams,
}: {
  searchParams: Promise<{ area?: string | string[] }>;
}) {
  let areas: Array<{ slug: string; name_en: string; name_ur: string; lat: number; lng: number }> = [];
  try {
    const rows = await getAllAreas();
    areas = rows.map((a) => ({ slug: a.slug, name_en: a.name_en, name_ur: a.name_ur, lat: a.lat, lng: a.lng }));
  } catch {
    console.error("[report] failed to load areas");
  }
  const sp = await searchParams;
  const requested = typeof sp.area === "string" ? sp.area : "";
  const initialAreaSlug = areas.some((a) => a.slug === requested) ? requested : "";
  return <ReportForm areas={areas} initialAreaSlug={initialAreaSlug} />;
}
