/**
 * Tiny in-memory fixed-window rate limiter.
 * Per server instance only — DB unique constraints remain the real guard for
 * dedupe and confirmations. Good enough for a hackathon demo and Vercel warm
 * lambdas.
 */
type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();
const MAX_BUCKETS = 5000;

export function rateLimit(key: string, limit: number, windowMs: number): { ok: boolean; retryAfterSec: number } {
  const now = Date.now();
  const existing = buckets.get(key);

  if (!existing || existing.resetAt <= now) {
    if (buckets.size >= MAX_BUCKETS) {
      // Drop expired entries; if still full, clear the oldest-ish entries.
      for (const [k, v] of buckets) {
        if (v.resetAt <= now) buckets.delete(k);
      }
      if (buckets.size >= MAX_BUCKETS) buckets.clear();
    }
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, retryAfterSec: Math.ceil(windowMs / 1000) };
  }

  existing.count += 1;
  if (existing.count > limit) {
    return { ok: false, retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)) };
  }
  return { ok: true, retryAfterSec: 0 };
}

export const RATE = {
  login: { limit: 8, windowMs: 10 * 60 * 1000 },
  reports: { limit: 25, windowMs: 10 * 60 * 1000 },
  confirm: { limit: 60, windowMs: 10 * 60 * 1000 },
  ai: { limit: 20, windowMs: 10 * 60 * 1000 },
  status: { limit: 120, windowMs: 10 * 60 * 1000 },
  tankers: { limit: 15, windowMs: 10 * 60 * 1000 },
} as const;
