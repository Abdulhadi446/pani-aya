import { randomUUID } from "node:crypto";
import { z } from "zod";
import { apiError, apiOk, clientIp, isUniqueViolation } from "@/lib/api";
import { roundCoord } from "@/lib/areas";
import { karachiDate } from "@/lib/dates";
import { rateLimit, RATE } from "@/lib/rate-limit";
import { getAllAreas, getAreaDetail } from "@/lib/server/areas";
import { resolveArea } from "@/lib/server/resolve";
import { getStorageBucket, getSupabaseAdmin } from "@/lib/supabase/server";
import {
  REPORT_TYPES,
  URGENCY_LEVELS,
  type PublicReport,
  type ReportRow,
  type ReportType,
  type UrgencyLevel,
} from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const deviceSchema = z
  .string()
  .trim()
  .min(8)
  .max(64)
  .regex(/^[A-Za-z0-9_-]+$/);

const PHOTO_MIME: Record<string, { ext: string; mime: string }> = {
  "image/jpeg": { ext: "jpg", mime: "image/jpeg" },
  "image/jpg": { ext: "jpg", mime: "image/jpeg" },
  "image/png": { ext: "png", mime: "image/png" },
  "image/webp": { ext: "webp", mime: "image/webp" },
};

const MAX_PHOTO_BYTES = 2 * 1024 * 1024;

function field(fd: FormData, name: string): string | null {
  const v = fd.get(name);
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t.length ? t : null;
}

function toPublic(row: ReportRow & { area?: { slug: string; name_en: string; name_ur: string } | null }, area: { slug: string; name_en: string; name_ur: string }, confirmations: number): PublicReport {
  const { device_id: _device, ...rest } = row;
  void _device;
  return {
    ...rest,
    confirmations,
    area_slug: area.slug,
    area_name_en: area.name_en,
    area_name_ur: area.name_ur,
  };
}

export async function POST(req: Request) {
  const ip = clientIp(req);
  const rl = rateLimit(`reports:${ip}`, RATE.reports.limit, RATE.reports.windowMs);
  if (!rl.ok) return apiError("rate_limited", 429);

  let fd: FormData;
  try {
    fd = await req.formData();
  } catch {
    return apiError("invalid_input", 400);
  }

  const deviceParsed = deviceSchema.safeParse(field(fd, "device_id") ?? "");
  if (!deviceParsed.success) return apiError("invalid_device", 400);
  const deviceId = deviceParsed.data;

  const typeParsed = z.enum(REPORT_TYPES).safeParse(field(fd, "type"));
  if (!typeParsed.success) return apiError("invalid_type", 400);
  const type: ReportType = typeParsed.data;

  const note = field(fd, "note");
  if (note && note.length > 280) return apiError("note_too_long", 400);

  // A photo is required for every report (a failed upload still lets the report through).
  const photoEntry = fd.get("photo");
  const photoFile =
    photoEntry && typeof photoEntry === "object" && "arrayBuffer" in photoEntry && "size" in photoEntry
      ? (photoEntry as File)
      : null;
  if (!photoFile || photoFile.size <= 0) return apiError("photo_required", 400);

  const areaSlug = field(fd, "area_slug");
  const latRaw = field(fd, "lat");
  const lngRaw = field(fd, "lng");
  let lat: number | null = null;
  let lng: number | null = null;
  if (latRaw !== null || lngRaw !== null) {
    const a = latRaw !== null ? Number(latRaw) : NaN;
    const b = lngRaw !== null ? Number(lngRaw) : NaN;
    if (!Number.isFinite(a) || !Number.isFinite(b) || Math.abs(a) > 90 || Math.abs(b) > 180) {
      return apiError("invalid_input", 400, "Invalid coordinates");
    }
    lat = roundCoord(a);
    lng = roundCoord(b);
  }
  if (!areaSlug && (lat === null || lng === null)) return apiError("area_required", 400);

  const supabase = getSupabaseAdmin();
  const areas = await getAllAreas();
  if (!areas.length) return apiError("no_areas", 500);

  const resolved = await resolveArea({ areaSlug, lat, lng });
  if (!resolved) return apiError("invalid_area", 400);
  const area = areas.find((a) => a.slug === resolved.area.slug);
  if (!area) return apiError("invalid_area", 400);

  const today = karachiDate();

  // Dedupe before uploading a photo so duplicates never create orphan files.
  const existingRes = await supabase
    .from("reports")
    .select("*")
    .eq("device_id", deviceId)
    .eq("area_id", area.id)
    .eq("type", type)
    .eq("report_date", today)
    .maybeSingle();
  if (existingRes.error) {
    console.error("[api/reports] dedupe lookup failed");
    return apiError("server_error", 500);
  }
  if (existingRes.data) {
    const existing = existingRes.data as ReportRow;
    const detail = await getAreaDetail(area.slug);
    const found = detail?.reports.find((r) => r.id === existing.id);
    const countRes = await supabase
      .from("confirmations")
      .select("id", { count: "exact", head: true })
      .eq("report_id", existing.id);
    const confirmations = found?.confirmations ?? countRes.count ?? 0;
    return apiOk({
      duplicate: true,
      report: found ?? toPublic(existing, area, confirmations),
      area: detail?.summary ?? null,
    });
  }

  // Photo upload: failures must never block the report itself.
  let photoUrl: string | null = null;
  let aiLabel: string | null = null;
  let aiConfidence: number | null = null;
  let aiReason: string | null = null;
  let aiUrgency: UrgencyLevel | null = null;

  const meta = PHOTO_MIME[photoFile.type.toLowerCase()];
  if (!meta) return apiError("photo_bad_type", 400);
  if (photoFile.size > MAX_PHOTO_BYTES) return apiError("photo_too_large", 413);

  // AI suggestion metadata is saved even if the photo upload fails.
  const label = field(fd, "ai_label");
  const confRaw = field(fd, "ai_confidence");
  const reason = field(fd, "ai_reason");
  const urgency = field(fd, "ai_urgency");
  if (label && (REPORT_TYPES as readonly string[]).includes(label)) {
    aiLabel = label;
    if (confRaw !== null) {
      const c = Number(confRaw);
      if (Number.isFinite(c)) aiConfidence = Math.max(0, Math.min(1, Math.round(c * 1000) / 1000));
    }
    if (reason) aiReason = reason.slice(0, 160);
  }
  if (urgency && (URGENCY_LEVELS as readonly string[]).includes(urgency)) {
    aiUrgency = urgency as UrgencyLevel;
  }

  try {
    const bytes = new Uint8Array(await photoFile.arrayBuffer());
    const path = `reports/${randomUUID()}.${meta.ext}`;
    const bucket = getStorageBucket();
    const { error: uploadError } = await supabase.storage
      .from(bucket)
      .upload(path, bytes, { contentType: meta.mime, upsert: false });
    if (uploadError) {
      console.warn("[api/reports] photo upload failed; continuing without photo");
    } else {
      const { data: pub } = supabase.storage.from(bucket).getPublicUrl(path);
      photoUrl = pub.publicUrl;
    }
  } catch {
    console.warn("[api/reports] photo processing failed; continuing without photo");
  }

  const insert = {
    area_id: area.id,
    type,
    status: "new",
    note,
    photo_url: photoUrl,
    ai_label: aiLabel,
    ai_confidence: aiConfidence,
    ai_reason: aiReason,
    ai_urgency: aiUrgency,
    lat: lat !== null && lng !== null ? lat : null,
    lng: lat !== null && lng !== null ? lng : null,
    device_id: deviceId,
    report_date: today,
    is_demo: false,
  };

  const inserted = await supabase.from("reports").insert(insert).select("*").single();
  if (inserted.error) {
    if (isUniqueViolation(inserted.error)) {
      // Concurrent duplicate: return the existing report.
      const again = await supabase
        .from("reports")
        .select("*")
        .eq("device_id", deviceId)
        .eq("area_id", area.id)
        .eq("type", type)
        .eq("report_date", today)
        .maybeSingle();
      if (again.data) {
        const detail = await getAreaDetail(area.slug);
        const found = detail?.reports.find((r) => r.id === (again.data as ReportRow).id);
        return apiOk({
          duplicate: true,
          report: found ?? toPublic(again.data as ReportRow, area, 0),
          area: detail?.summary ?? null,
        });
      }
      return apiError("server_error", 500);
    }
    console.error("[api/reports] insert failed");
    return apiError("server_error", 500);
  }

  const row = inserted.data as ReportRow;
  const detail = await getAreaDetail(area.slug);
  return apiOk(
    {
      duplicate: false,
      report: detail?.reports.find((r) => r.id === row.id) ?? toPublic(row, area, 0),
      area: detail?.summary ?? null,
    },
    201,
  );
}
