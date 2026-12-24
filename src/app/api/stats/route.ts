import { apiError, apiOk } from "@/lib/api";
import { getAppStats } from "@/lib/server/areas";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const stats = await getAppStats();
    return apiOk({ stats });
  } catch {
    console.error("[api/stats] failed to load data");
    return apiError("server_error", 500);
  }
}
