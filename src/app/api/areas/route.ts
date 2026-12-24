import { apiError, apiOk } from "@/lib/api";
import { getAreasData } from "@/lib/server/areas";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const data = await getAreasData();
    return apiOk({ today: data.today, areas: data.summaries, reports: data.reports });
  } catch {
    console.error("[api/areas] failed to load data");
    return apiError("server_error", 500);
  }
}
