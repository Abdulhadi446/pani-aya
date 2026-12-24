import { z } from "zod";
import { apiError, apiOk, clientIp } from "@/lib/api";
import { rateLimit, RATE } from "@/lib/rate-limit";
import { getTankerQueue, type TankerRow } from "@/lib/server/tankers";
import { getSupabaseAdmin } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const uuidSchema = z.string().uuid();
const deviceSchema = z
  .string()
  .trim()
  .min(8)
  .max(64)
  .regex(/^[A-Za-z0-9_-]+$/);
const bodySchema = z.object({ device_id: deviceSchema });

/** A device can cancel its own queued or dispatched tanker request. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const ip = clientIp(req);
  const rl = rateLimit(`tanker-cancel:${ip}`, RATE.tankers.limit, RATE.tankers.windowMs);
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
  if (!parsed.success) return apiError("invalid_device", 400);
  const deviceId = parsed.data.device_id;

  const supabase = getSupabaseAdmin();
  const existingRes = await supabase.from("tanker_requests").select("*").eq("id", id).maybeSingle();
  if (existingRes.error) {
    console.error("[api/tankers/cancel] lookup failed");
    return apiError("server_error", 500);
  }
  if (!existingRes.data) return apiError("tanker_not_found", 404);
  const existing = existingRes.data as TankerRow;
  if (existing.device_id !== deviceId) return apiError("tanker_not_found", 404);

  if (existing.status === "completed") return apiError("tanker_invalid_status", 409);
  if (existing.status === "cancelled") {
    try {
      const payload = await getTankerQueue(deviceId);
      return apiOk({ ok: true, ...payload });
    } catch {
      return apiError("server_error", 500);
    }
  }

  const updated = await supabase
    .from("tanker_requests")
    .update({ status: "cancelled", updated_at: new Date().toISOString() })
    .eq("id", id)
    .select("id")
    .single();
  if (updated.error) {
    console.error("[api/tankers/cancel] update failed");
    return apiError("server_error", 500);
  }

  try {
    const payload = await getTankerQueue(deviceId);
    return apiOk({ ok: true, ...payload });
  } catch {
    return apiError("server_error", 500);
  }
}
