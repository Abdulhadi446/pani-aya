import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AreaView } from "@/components/area/area-view";
import { areaName } from "@/lib/areas";
import { getDictionary } from "@/lib/dictionary";
import { getAreaDetail } from "@/lib/server/areas";
import { getServerLang } from "@/lib/server/lang";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const lang = await getServerLang();
  const dict = getDictionary(lang);
  const detail = await getAreaDetail(slug).catch(() => null);
  if (!detail) return { title: `${dict.errors.area_not_found} — ${dict.meta.appName}` };
  const name = areaName(detail.area, lang);
  return {
    title: `${name} — ${dict.area.streakHeading} — ${dict.meta.appName}`,
    description: `${name}, Karachi: ${detail.summary.streak} ${
      detail.summary.streak === 1 ? dict.common.day : dict.common.days
    } ${dict.area.streakHeading.toLowerCase()} · ${dict.common.basedOnCommunity}`,
  };
}

export default async function AreaPage({ params }: Params) {
  const { slug } = await params;
  const detail = await getAreaDetail(slug).catch(() => null);
  if (!detail) notFound();
  return <AreaView initial={detail} />;
}
