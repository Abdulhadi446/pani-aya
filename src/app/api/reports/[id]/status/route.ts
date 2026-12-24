import { z } from "zod";
import { apiError, apiOk, clientIp } from "@/lib/api";
import { isAdminAuthenticated } from "@/lib/auth";
import { rateLimit, RATE } from "@/lib/rate-limit";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { REPORT_STATUSES, type ReportRow } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const uuidSchema = z.string().uuid();

const nullableText = (max: number) =>
  z
    .union([z.string(), z.null()])
    .optional()
    .transform((v) => {
      if (v === undefined) return undefined;
      if (v === null) return null;
      const t = v.trim();
      return t.length ? t.slice(0, max) : null;
    });

const bodySchema = z.object({
  status: z.enum(REPORT_STATUSES),
  eta_text: nullableText(160),
  admin_note: nullableText(280),
});

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!(await isAdminAuthenticated())) return apiError("unauthorized", 401);

  const ip = clientIp(req);
  const rl = rateLimit(`status:${ip}`, RATE.status.limit, RATE.status.windowMs);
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
  if (!parsed.success) return apiError("invalid_status", 400);

  const supabase = getSupabaseAdmin();
  const existingRes = await supabase.from("reports").select("*").eq("id", id).maybeSingle();
  if (existingRes.error) {
    console.error("[api/status] lookup failed");
    return apiError("server_error", 500);
  }
  if (!existingRes.data) return apiError("report_not_found", 404);
  const existing = existingRes.data as ReportRow;

  const { status, eta_text, admin_note } = parsed.data;

  const update: Record<string, unknown> = {
    status,
    resolved_at:
      status === "resolved" ? existing.resolved_at ?? new Date().toISOString() : null,
    updated_at: new Date().toISOString(),
  };
  if (eta_text !== undefined) update.eta_text = eta_text;
  if (admin_note !== undefined) update.admin_note = admin_note;

  const updated = await supabase.from("reports").update(update).eq("id", id).select("*").single();
  if (updated.error) {
    console.error("[api/status] update failed");
    return apiError("server_error", 500);
  }

  const { device_id: _device, ...rest } = updated.data as ReportRow;
  void _device;
  return apiOk({ ok: true, report: rest });
}
