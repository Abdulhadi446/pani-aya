import { apiError, apiOk, clientIp } from "@/lib/api";
import { rateLimit, RATE } from "@/lib/rate-limit";
import { TRIAGE_FAILED, triagePhoto } from "@/lib/server/ai";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED: Record<string, "image/jpeg" | "image/png" | "image/webp"> = {
  "image/jpeg": "image/jpeg",
  "image/jpg": "image/jpeg",
  "image/png": "image/png",
  "image/webp": "image/webp",
};

const MAX_BYTES = 2 * 1024 * 1024;

export async function POST(req: Request) {
  const ip = clientIp(req);
  const rl = rateLimit(`ai-triage:${ip}`, RATE.ai.limit, RATE.ai.windowMs);
  if (!rl.ok) return apiError("rate_limited", 429);

  let fd: FormData;
  try {
    fd = await req.formData();
  } catch {
    return apiError("invalid_input", 400);
  }
  const entry = fd.get("photo");
  if (!entry || typeof entry !== "object" || !("arrayBuffer" in entry) || !("size" in entry)) {
    return apiError("invalid_input", 400);
  }
  const file = entry as File;
  const mime = ALLOWED[file.type.toLowerCase()];
  if (!mime) return apiError("photo_bad_type", 400);
  if (file.size <= 0) return apiError("invalid_input", 400);
  if (file.size > MAX_BYTES) return apiError("photo_too_large", 413);

  try {
    const base64 = Buffer.from(await file.arrayBuffer()).toString("base64");
    const result = await triagePhoto(base64, mime);
    // Always 200 so the client can simply hide the suggestion when ok=false.
    return apiOk({ suggestion: result.ok ? result : TRIAGE_FAILED });
  } catch {
    return apiOk({ suggestion: TRIAGE_FAILED });
  }
}
