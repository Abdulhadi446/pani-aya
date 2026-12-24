import { z } from "zod";
import { apiError, apiOk, clientIp } from "@/lib/api";
import { rateLimit, RATE } from "@/lib/rate-limit";
import { generateComplaint } from "@/lib/server/ai";
import { getAreaComplaintContext } from "@/lib/server/areas";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.object({
  slug: z.string().trim().min(1).max(80),
  language: z.enum(["en", "ur"]),
  note: z.string().max(400).optional(),
});

export async function POST(req: Request) {
  const ip = clientIp(req);
  const rl = rateLimit(`ai-complaint:${ip}`, RATE.ai.limit, RATE.ai.windowMs);
  if (!rl.ok) return apiError("rate_limited", 429);

  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return apiError("invalid_input", 400);
  }
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) return apiError("invalid_input", 400);

  const { slug, language } = parsed.data;
  const note = parsed.data.note?.trim();
  if (note && note.length > 280) return apiError("note_too_long", 400);

  try {
    const ctx = await getAreaComplaintContext(slug);
    if (!ctx) return apiError("area_not_found", 404);
    const result = await generateComplaint(ctx, language, note || undefined);
    return apiOk({ complaint: result });
  } catch {
    console.error("[api/ai/complaint] failed");
    return apiError("server_error", 500);
  }
}
