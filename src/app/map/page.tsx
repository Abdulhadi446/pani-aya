import type { Metadata } from "next";
import { MapExplorer } from "@/components/map/map-explorer";
import { getDictionary } from "@/lib/dictionary";
import { getAreasData } from "@/lib/server/areas";
import { getServerLang } from "@/lib/server/lang";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getServerLang();
  const dict = getDictionary(lang);
  return { title: `${dict.map.title} — ${dict.meta.appName}`, description: dict.map.subtitle };
}

export default async function MapPage() {
  const data = await getAreasData();
  return <MapExplorer initialAreas={data.summaries} initialReports={data.reports} />;
}
