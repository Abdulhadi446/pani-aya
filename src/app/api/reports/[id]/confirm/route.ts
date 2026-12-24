import { z } from "zod";
import { apiError, apiOk, clientIp, isUniqueViolation } from "@/lib/api";
import { rateLimit, RATE } from "@/lib/rate-limit";
import { getSupabaseAdmin } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const uuidSchema = z.string().uuid();
const bodySchema = z.object({
  device_id: z
    .string()
    .trim()
    .min(8)
    .max(64)
    .regex(/^[A-Za-z0-9_-]+$/),
});

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const ip = clientIp(req);
  const rl = rateLimit(`confirm:${ip}`, RATE.confirm.limit, RATE.confirm.windowMs);
  if (!rl.ok) return apiError("rate_limited", 429);

  const { id } = await ctx.params;
  if (!uuidSchema.safeParse(id).success) return apiError("report_not_found", 404);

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
  const reportRes = await supabase
    .from("reports")
    .select("id,type,status")
    .eq("id", id)
    .maybeSingle();
  if (reportRes.error) {
    console.error("[api/confirm] lookup failed");
    return apiError("server_error", 500);
  }
  if (!reportRes.data) return apiError("report_not_found", 404);

  const report = reportRes.data as { id: string; type: string; status: string };
  if (report.type !== "missed_water") return apiError("confirm_not_missed", 409);
  if (report.status === "resolved") return apiError("confirm_resolved", 409);

  let already = false;
  const insert = await supabase
    .from("confirmations")
    .insert({ report_id: id, device_id: deviceId })
    .select("id")
    .single();
  if (insert.error) {
    if (isUniqueViolation(insert.error)) {
      already = true;
    } else {
      console.error("[api/confirm] insert failed");
      return apiError("server_error", 500);
    }
  }

  const countRes = await supabase
    .from("confirmations")
    .select("id", { count: "exact", head: true })
    .eq("report_id", id);
  if (countRes.error) {
    console.error("[api/confirm] count failed");
    return apiError("server_error", 500);
  }

  return apiOk({ confirmed: true, already, confirmations: countRes.count ?? 0 });
}
