import { apiError, apiOk } from "@/lib/api";
import { getAreaDetail } from "@/lib/server/areas";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await ctx.params;
    const detail = await getAreaDetail(slug);
    if (!detail) return apiError("area_not_found", 404);
    return apiOk({
      area: detail.area,
      summary: detail.summary,
      reports: detail.reports,
      window: detail.window,
      missed_by_day: detail.missed_by_day,
      today: detail.today,
    });
  } catch {
    console.error("[api/areas/slug] failed to load data");
    return apiError("server_error", 500);
  }
}
