import { z } from "zod";
import { apiError, apiOk, clientIp } from "@/lib/api";
import { isAdminAuthenticated } from "@/lib/auth";
import { rateLimit, RATE } from "@/lib/rate-limit";
import { getTankerQueue, type TankerRow } from "@/lib/server/tankers";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { TANKER_STATUSES, type TankerStatus } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const uuidSchema = z.string().uuid();

const bodySchema = z.object({
  status: z.enum(TANKER_STATUSES),
});

const ALLOWED_TRANSITIONS: Record<TankerStatus, TankerStatus[]> = {
  queued: [],
  dispatched: ["queued"],
  completed: ["queued", "dispatched", "completed"],
  cancelled: ["queued", "dispatched", "cancelled"],
};

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!(await isAdminAuthenticated())) return apiError("unauthorized", 401);

  const ip = clientIp(req);
  const rl = rateLimit(`tanker-status:${ip}`, RATE.status.limit, RATE.status.windowMs);
  if (!rl.ok) return apiError("rate_limited", 429);

  const { id } = await ctx.params;
  if (!uuidSchema.safeParse(id).success) return apiError("tanker_not_found", 404);

  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return apiError("invalid_input", 400);
  }
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) return apiError("tanker_invalid_status", 400);

  const supabase = getSupabaseAdmin();
  const existingRes = await supabase.from("tanker_requests").select("*").eq("id", id).maybeSingle();
  if (existingRes.error) {
    console.error("[api/tankers/status] lookup failed");
    return apiError("server_error", 500);
  }
  if (!existingRes.data) return apiError("tanker_not_found", 404);
  const existing = existingRes.data as TankerRow;

  const next = parsed.data.status;
  if (next === existing.status) {
    if (next === "completed" || next === "cancelled") {
      try {
        const payload = await getTankerQueue(null);
        return apiOk({ ok: true, queue: payload });
      } catch {
        return apiError("server_error", 500);
      }
    }
  }
  const allowed = ALLOWED_TRANSITIONS[next];
  if (!allowed.includes(existing.status)) return apiError("tanker_invalid_status", 409);

  const now = new Date().toISOString();
  const update: Record<string, unknown> = { status: next, updated_at: now };
  if (next === "dispatched") update.dispatched_at = existing.dispatched_at ?? now;
  if (next === "completed") {
    update.dispatched_at = existing.dispatched_at ?? now;
    update.completed_at = now;
  }

  const updated = await supabase.from("tanker_requests").update(update).eq("id", id).select("id").single();
  if (updated.error) {
    console.error("[api/tankers/status] update failed");
    return apiError("server_error", 500);
  }

  try {
    const payload = await getTankerQueue(null);
    return apiOk({ ok: true, queue: payload });
  } catch {
    return apiError("server_error", 500);
  }
}
