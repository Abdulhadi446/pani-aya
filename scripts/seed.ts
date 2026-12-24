/**
 * Seed / reset demo data for Pani Aya?.
 *
 * - Uses the Supabase REST API with the server secret key (never imported by browser code).
 * - Dates are relative to the run day in Asia/Karachi, so "today" always has reports
 *   and Lyari always shows a 5-day missed-water streak.
 * - Seeds only real reference areas (Karachi neighbourhoods). No sample reports,
 *   confirmations, or tanker requests are inserted.
 *
 * Usage:
 *   npm run db:seed    # upsert reference areas; remove any demo rows
 *   npm run db:reset   # clear areas/reports/confirmations/tanker_requests, then reseed areas
 */
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { formatInTimeZone } from "date-fns-tz";
import { AREA_SEEDS } from "../src/lib/areas";
import { KARACHI_TZ } from "../src/lib/dates";
import type { ReportStatus, ReportType, TankerStatus, UrgencyLevel } from "../src/lib/types";

if (existsSync(".env")) {
  process.loadEnvFile(".env");
}

const SUPABASE_URL = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/$/, "");
const KEY = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || "";

if (!SUPABASE_URL || !KEY) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY / SUPABASE_SERVICE_ROLE_KEY in .env");
  process.exit(1);
}

const RESET = process.argv.includes("--reset");
const NOW = new Date();
const TODAY = formatInTimeZone(NOW, KARACHI_TZ, "yyyy-MM-dd");

const headers = {
  apikey: KEY,
  Authorization: `Bearer ${KEY}`,
  "Content-Type": "application/json",
};

async function rest(path: string, init: RequestInit = {}): Promise<Response> {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...init,
    headers: { ...headers, ...(init.headers ?? {}) },
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`REST ${init.method ?? "GET"} ${path.split("?")[0]} failed (${res.status}): ${body.slice(0, 500)}`);
  }
  return res;
}

function detUuid(key: string): string {
  const h = createHash("sha256").update(key).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

type SeedReport = {
  key: string;
  slug: string;
  type: ReportType;
  status: ReportStatus;
  dayOffset: number; // 0 = today, -1 = yesterday
  hour: number;
  minute: number;
  note: string;
  confirmations: number;
  eta_text?: string;
  admin_note?: string;
  resolvedMinutesAgo?: number;
  latOffset?: number;
  lngOffset?: number;
  ai?: { label: ReportType; confidence: number; reason: string; urgency?: UrgencyLevel };
};

type SeedTanker = {
  key: string;
  slug: string;
  status: TankerStatus;
  hour: number;
  minute: number;
  note: string;
};

// No sample/demo reports or tanker requests are seeded.
// Real community submissions are stored by the app (is_demo = false).
void (null as unknown as SeedReport | SeedTanker);

async function main() {
  console.log(`Seeding Pani Aya? demo data${RESET ? " (full reset)" : ""} for Karachi date ${TODAY}…`);

  const zero = "00000000-0000-0000-0000-000000000000";

  if (RESET) {
    await rest(`confirmations?report_id=neq.${zero}`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
    await rest(`tanker_requests?id=neq.${zero}`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
    await rest(`reports?id=neq.${zero}`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
    await rest(`areas?id=neq.${zero}`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
  } else {
    // Remove only demo reports (confirmations cascade) and demo tanker rows; keep resident-created rows.
    await rest(`tanker_requests?is_demo=eq.true`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
    await rest(`reports?is_demo=eq.true`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
  }

  // Areas (deterministic ids, upsert by slug)
  const areaRows = AREA_SEEDS.map((a) => ({
    id: detUuid(`area:${a.slug}`),
    slug: a.slug,
    name_en: a.name_en,
    name_ur: a.name_ur,
    lat: a.lat,
    lng: a.lng,
    is_demo: true,
  }));
  await rest("areas?on_conflict=slug", {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify(areaRows),
  });


  const reportRows: Array<Record<string, unknown>> = [];
  const confirmationRows: Array<Record<string, unknown>> = [];

  console.log(
    `Done. Areas: ${areaRows.length}, reports: ${reportRows.length}, confirmations: ${confirmationRows.length}, tankers: 0.`,
  );
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
