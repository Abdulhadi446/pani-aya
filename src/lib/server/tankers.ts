import "server-only";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { karachiDate, startOfKarachiDay } from "@/lib/dates";
import { getAllAreas } from "@/lib/server/areas";
import type { PublicTankerRequest, TankerQueuePayload, TankerStatus } from "@/lib/types";

/** Public queue used when a device id is not needed (admin views). */
export async function getTankerQueueForAdmin() {
  return getTankerQueue(null);
}

export type TankerRow = {
  id: string;
  device_id: string;
  area_id: string;
  note: string | null;
  status: TankerStatus;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
  dispatched_at?: string | null;
  completed_at?: string | null;
};

/**
 * Public tanker queue for today. Positions count queued requests from 1.
 * Active requests (queued / dispatched) are always included; finished requests
 * appear only for the current Karachi day.
 */
export async function getTankerQueue(deviceId: string | null): Promise<TankerQueuePayload> {
  const supabase = getSupabaseAdmin();
  const today = karachiDate();
  const startIso = startOfKarachiDay(new Date()).toISOString();

  const [rowsRes, areas] = await Promise.all([
    supabase
      .from("tanker_requests")
      .select("id,device_id,area_id,note,status,is_demo,created_at,updated_at,dispatched_at,completed_at")
      .order("created_at", { ascending: true })
      .limit(500),
    getAllAreas(),
  ]);
  if (rowsRes.error) throw new Error(`Failed to load tanker requests: ${rowsRes.error.message}`);

  const areaById = new Map(areas.map((a) => [a.id, a]));
  const rows = ((rowsRes.data ?? []) as TankerRow[])
    .filter((r) => {
      const active = r.status === "queued" || r.status === "dispatched";
      return (active || r.created_at >= startIso) && areaById.has(r.area_id);
    })
    .sort((a, b) => (a.created_at < b.created_at ? -1 : a.created_at > b.created_at ? 1 : a.id.localeCompare(b.id)));

  const queued = rows.filter((r) => r.status === "queued");
  const dispatched = rows.filter((r) => r.status === "dispatched");
  const finished = rows
    .filter((r) => r.status === "completed" || r.status === "cancelled")
    .sort((a, b) => (a.created_at < b.created_at ? 1 : -1));

  const positionById = new Map<string, number>();
  queued.forEach((r, i) => positionById.set(r.id, i + 1));

  const toPublic = (r: TankerRow): PublicTankerRequest => {
    const area = areaById.get(r.area_id)!;
    return {
      id: r.id,
      area_slug: area.slug,
      area_name_en: area.name_en,
      area_name_ur: area.name_ur,
      status: r.status,
      note: r.note,
      created_at: r.created_at,
      updated_at: r.updated_at,
      position: positionById.get(r.id) ?? null,
      is_demo: r.is_demo,
      is_mine: Boolean(deviceId && r.device_id === deviceId),
    };
  };

  const queue = [...queued, ...dispatched, ...finished].map(toPublic);

  let mine: PublicTankerRequest | null = null;
  if (deviceId) {
    const myRows = rows.filter((r) => r.device_id === deviceId);
    const activeMine = myRows.find((r) => r.status === "queued" || r.status === "dispatched");
    const latestMine = activeMine ?? [...myRows].sort((a, b) => (a.created_at < b.created_at ? 1 : -1))[0];
    if (latestMine) mine = toPublic(latestMine);
  }

  return {
    today,
    queue,
    mine,
    counts: {
      queued: queued.length,
      dispatched: dispatched.length,
      completed: rows.filter((r) => r.status === "completed").length,
    },
  };
}
