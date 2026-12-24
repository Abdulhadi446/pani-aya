import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError, clientIp } from "@/lib/api";
import {
  ADMIN_COOKIE,
  ADMIN_SESSION_HOURS,
  adminCookieOptions,
  createAdminToken,
  verifyAdminPassword,
} from "@/lib/auth";
import { rateLimit, RATE } from "@/lib/rate-limit";

export const runtime = "nodejs";

const schema = z.object({ password: z.string().min(1).max(200) });

export async function POST(req: Request) {
  const ip = clientIp(req);
  const rl = rateLimit(`login:${ip}`, RATE.login.limit, RATE.login.windowMs);
  if (!rl.ok) {
    const res = apiError("rate_limited", 429);
    res.headers.set("Retry-After", String(rl.retryAfterSec));
    return res;
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return apiError("invalid_input", 400);
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return apiError("unauthorized", 401);

  if (!verifyAdminPassword(parsed.data.password)) {
    return apiError("unauthorized", 401);
  }

  const token = await createAdminToken();
  if (!token) return apiError("server_error", 500, "Admin session is not configured");

  const res = NextResponse.json({ ok: true }, { status: 200 });
  res.cookies.set(ADMIN_COOKIE, token, adminCookieOptions(ADMIN_SESSION_HOURS * 60 * 60));
  return res;
}
