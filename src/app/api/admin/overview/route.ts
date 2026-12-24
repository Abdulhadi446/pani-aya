import { NextResponse } from "next/server";
import { apiError } from "@/lib/api";
import { isAdminAuthenticated } from "@/lib/auth";
import { getAdminData } from "@/lib/server/areas";
import { getTankerQueueForAdmin } from "@/lib/server/tankers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Admin-only fresh snapshot of summaries, reports and stats for dashboard refresh. */
export async function GET() {
  if (!(await isAdminAuthenticated())) return apiError("unauthorized", 401);
  try {
    const [data, tankers] = await Promise.all([getAdminData(), getTankerQueueForAdmin()]);
    return NextResponse.json({ ...data, tankers }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    console.error("[api/admin/overview] failed to load data");
    return apiError("server_error", 500);
  }
}
