import { z } from "zod";
import { apiError, apiOk, clientIp, isUniqueViolation } from "@/lib/api";
import { rateLimit, RATE } from "@/lib/rate-limit";
import { getAllAreas } from "@/lib/server/areas";
import { getTankerQueue } from "@/lib/server/tankers";
import { getSupabaseAdmin } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const deviceSchema = z
  .string()
  .trim()
  .min(8)
  .max(64)
  .regex(/^[A-Za-z0-9_-]+$/);

const bodySchema = z.object({
  device_id: deviceSchema,
  area_slug: z.string().trim().min(1).max(80),
  note: z
    .string()
    .trim()
    .max(280)
    .optional()
    .transform((v) => (v && v.length ? v : undefined)),
});

export async function GET(req: Request) {
  const url = new URL(req.url);
  const rawDevice = url.searchParams.get("device_id");
  const parsed = rawDevice ? deviceSchema.safeParse(rawDevice) : null;
  const deviceId = parsed?.success ? parsed.data : null;
  try {
    const payload = await getTankerQueue(deviceId);
    return apiOk(payload);
  } catch {
    console.error("[api/tankers] failed to load queue");
    return apiError("server_error", 500);
  }
}

export async function POST(req: Request) {
  const ip = clientIp(req);
  const rl = rateLimit(`tankers:${ip}`, RATE.tankers.limit, RATE.tankers.windowMs);
  if (!rl.ok) return apiError("rate_limited", 429);

  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return apiError("invalid_input", 400);
  }
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    if (first?.path[0] === "device_id") return apiError("invalid_device", 400);
    if (first?.path[0] === "note") return apiError("note_too_long", 400);
    return apiError("invalid_input", 400);
  }
  const { device_id: deviceId, area_slug: areaSlug, note } = parsed.data;

  const supabase = getSupabaseAdmin();
  let areas;
  try {
    areas = await getAllAreas();
  } catch {
    return apiError("server_error", 500);
  }
  const area = areas.find((a) => a.slug === areaSlug);
  if (!area) return apiError("invalid_area", 400);

  // One active request per device: return the existing one rather than duplicating.
  const existing = await supabase
    .from("tanker_requests")
    .select("id,status")
    .eq("device_id", deviceId)
    .in("status", ["queued", "dispatched"])
    .limit(1);
  if (existing.error) {
    console.error("[api/tankers] active lookup failed");
    return apiError("server_error", 500);
  }
  if (existing.data && existing.data.length > 0) {
    try {
      const payload = await getTankerQueue(deviceId);
      return apiOk({ already_active: true, ...payload });
    } catch {
      return apiError("server_error", 500);
    }
  }

  const inserted = await supabase
    .from("tanker_requests")
    .insert({ device_id: deviceId, area_id: area.id, note: note ?? null, status: "queued", is_demo: false })
    .select("id")
    .single();

  if (inserted.error) {
    if (isUniqueViolation(inserted.error)) {
      try {
        const payload = await getTankerQueue(deviceId);
        return apiOk({ already_active: true, ...payload });
      } catch {
        return apiError("server_error", 500);
      }
    }
    console.error("[api/tankers] insert failed");
    return apiError("server_error", 500);
  }

  try {
    const payload = await getTankerQueue(deviceId);
    return apiOk({ already_active: false, ...payload }, 201);
  } catch {
    return apiError("server_error", 500);
  }
}
