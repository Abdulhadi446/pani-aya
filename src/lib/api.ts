import { NextResponse } from "next/server";

export type ApiErrorCode =
  | "generic"
  | "network"
  | "invalid_input"
  | "invalid_device"
  | "invalid_type"
  | "invalid_area"
  | "area_required"
  | "note_too_long"
  | "not_found"
  | "report_not_found"
  | "area_not_found"
  | "rate_limited"
  | "confirm_resolved"
  | "confirm_not_missed"
  | "unauthorized"
  | "invalid_status"
  | "dispatched_only_missed"
  | "photo_too_large"
  | "photo_bad_type"
  | "photo_required"
  | "tanker_not_found"
  | "tanker_invalid_status"
  | "no_areas"
  | "server_error"
  | "invalid_language"
  | "triage_failed"
  | "complaint_failed";

export function apiError(code: ApiErrorCode, status: number, message?: string) {
  return NextResponse.json({ error: code, message: message ?? code }, { status });
}

export function apiOk<T extends Record<string, unknown>>(data: T, status = 200) {
  return NextResponse.json(data, { status });
}

/** Best-effort client IP for rate limiting (Vercel sets x-forwarded-for). */
export function clientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0]!.trim().slice(0, 80);
  return req.headers.get("x-real-ip")?.slice(0, 80) ?? "local";
}

export function isUniqueViolation(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const e = err as { code?: string; message?: string };
  return e.code === "23505" || /duplicate key|unique constraint/i.test(e.message ?? "");
}
