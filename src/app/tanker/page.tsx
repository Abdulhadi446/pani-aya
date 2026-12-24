import type { Metadata } from "next";
import { TankerView } from "@/components/tanker/tanker-view";
import { getDictionary } from "@/lib/dictionary";
import { getAllAreas } from "@/lib/server/areas";
import { getServerLang } from "@/lib/server/lang";
import { getTankerQueue } from "@/lib/server/tankers";
import type { TankerQueuePayload } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getServerLang();
  const dict = getDictionary(lang);
  return { title: `${dict.tanker.title} — ${dict.meta.appName}`, description: dict.tanker.subtitle };
}

const EMPTY_QUEUE: TankerQueuePayload = {
  today: "",
  queue: [],
  mine: null,
  counts: { queued: 0, dispatched: 0, completed: 0 },
};

export default async function TankerPage() {
  let areas: Array<{ slug: string; name_en: string; name_ur: string; lat: number; lng: number }> = [];
  let initialQueue: TankerQueuePayload = EMPTY_QUEUE;
  try {
    const [rows, queue] = await Promise.all([getAllAreas(), getTankerQueue(null)]);
    areas = rows.map((a) => ({ slug: a.slug, name_en: a.name_en, name_ur: a.name_ur, lat: a.lat, lng: a.lng }));
    initialQueue = queue;
  } catch {
    console.error("[tanker] failed to load tanker page data");
  }
  return <TankerView areas={areas} initialQueue={initialQueue} />;
}
