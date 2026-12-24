/**
 * Seed / reset demo data for Pani Aya?.
 *
 * - Uses the Supabase REST API with the server secret key (never imported by browser code).
 * - Dates are relative to the run day in Asia/Karachi, so "today" always has reports
 *   and Lyari always shows a 5-day missed-water streak.
 * - All seeded rows have is_demo = true.
 *
 * Usage:
 *   npm run db:seed    # replace demo rows, keep non-demo rows/areas
 *   npm run db:reset   # clear areas/reports/confirmations, then reseed
 */
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { formatInTimeZone } from "date-fns-tz";
import { AREA_SEEDS } from "../src/lib/areas";
import { addDateDays, KARACHI_TZ, karachiLocalToDate, startOfKarachiDay } from "../src/lib/dates";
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

/**
 * 20 demo reports across all 12 areas. Confirmations only on missed-water reports.
 * Resolved reports: Mauripur missed (d-2), Gizri got water (d-1), Saddar pothole (d-1).
 */
const SEED_REPORTS: SeedReport[] = [
  // Lyari — 5 missed days in a row (d-4 … d0), streak 5
  {
    key: "lyari-d4",
    slug: "lyari",
    type: "missed_water",
    status: "seen",
    dayOffset: -4,
    hour: 9,
    minute: 30,
    note: "No water in the lane for four days. Tanker has not come.",
    confirmations: 12,
    admin_note: "Report seen by local desk.",
  },
  {
    key: "lyari-d3",
    slug: "lyari",
    type: "missed_water",
    status: "seen",
    dayOffset: -3,
    hour: 10,
    minute: 15,
    note: "Taps dry again today. Whole street is waiting.",
    confirmations: 9,
  },
  {
    key: "lyari-d2",
    slug: "lyari",
    type: "missed_water",
    status: "seen",
    dayOffset: -2,
    hour: 11,
    minute: 5,
    note: "Still no water. Neighbours are buying tankers.",
    confirmations: 7,
  },
  {
    key: "lyari-d1",
    slug: "lyari",
    type: "missed_water",
    status: "dispatched",
    dayOffset: -1,
    hour: 10,
    minute: 40,
    note: "Third day with no supply. Please update when a tanker is expected.",
    confirmations: 8,
    eta_text: "Tanker expected 6–8 PM",
    admin_note: "Report seen and escalated to the local water board queue.",
  },
  {
    key: "lyari-d0",
    slug: "lyari",
    type: "missed_water",
    status: "new",
    dayOffset: 0,
    hour: 9,
    minute: 20,
    note: "No water since morning. Street tank is also empty.",
    confirmations: 4,
  },

  // Baldia Town — missed d-1, d0 (streak 2)
  {
    key: "baldia-d1",
    slug: "baldia-town",
    type: "missed_water",
    status: "seen",
    dayOffset: -1,
    hour: 12,
    minute: 10,
    note: "No supply yesterday or today morning.",
    confirmations: 6,
  },
  {
    key: "baldia-d0",
    slug: "baldia-town",
    type: "missed_water",
    status: "new",
    dayOffset: 0,
    hour: 9,
    minute: 45,
    note: "Lines are dry in our block again today.",
    confirmations: 3,
  },

  // Hijrat Colony — missed d-1, d0 (streak 2)
  {
    key: "hijrat-d1",
    slug: "hijrat-colony",
    type: "missed_water",
    status: "seen",
    dayOffset: -1,
    hour: 13,
    minute: 0,
    note: "Low pressure since morning, now nothing at all.",
    confirmations: 5,
  },
  {
    key: "hijrat-d0",
    slug: "hijrat-colony",
    type: "missed_water",
    status: "new",
    dayOffset: 0,
    hour: 10,
    minute: 10,
    note: "No water today. Second day in a row.",
    confirmations: 3,
  },

  // Lines Area — missed d-1 (streak 1) + flood d-2
  {
    key: "lines-d2-flood",
    slug: "lines-area",
    type: "flood",
    status: "dispatched",
    dayOffset: -2,
    hour: 17,
    minute: 30,
    note: "Rain water standing near the main road for hours.",
    confirmations: 0,
    eta_text: "Drainage crew scheduled for this morning",
    admin_note: "Seen and escalated to the drainage crew.",
    ai: { label: "flood", confidence: 0.86, reason: "Standing water on a street after rain.", urgency: "high" },
  },
  {
    key: "lines-d1-missed",
    slug: "lines-area",
    type: "missed_water",
    status: "seen",
    dayOffset: -1,
    hour: 9,
    minute: 50,
    note: "No water after yesterday's rain. Pipeline issue suspected.",
    confirmations: 4,
  },

  // Mauripur — missed d-2 resolved (now-3h) + got_water d0
  {
    key: "mauripur-d2-missed",
    slug: "mauripur",
    type: "missed_water",
    status: "resolved",
    dayOffset: -2,
    hour: 11,
    minute: 20,
    note: "No water for two days. Tanker finally came today.",
    confirmations: 5,
    resolvedMinutesAgo: 180,
  },
  {
    key: "mauripur-d0-got",
    slug: "mauripur",
    type: "got_water",
    status: "new",
    dayOffset: 0,
    hour: 8,
    minute: 45,
    note: "Water arrived this morning — tanker filled the street tank.",
    confirmations: 0,
  },

  // Kharadar — got_water d0
  {
    key: "kharadar-d0-got",
    slug: "kharadar",
    type: "got_water",
    status: "new",
    dayOffset: 0,
    hour: 8,
    minute: 15,
    note: "Supply came early today, pressure is okay.",
    confirmations: 0,
  },

  // Clifton — got_water d0
  {
    key: "clifton-d0-got",
    slug: "clifton",
    type: "got_water",
    status: "new",
    dayOffset: 0,
    hour: 7,
    minute: 50,
    note: "Water in the taps this morning.",
    confirmations: 0,
  },

  // Gizri — got_water d-1 resolved (now-7h)
  {
    key: "gizri-d1-got",
    slug: "gizri",
    type: "got_water",
    status: "resolved",
    dayOffset: -1,
    hour: 10,
    minute: 30,
    note: "Water came yesterday afternoon.",
    confirmations: 0,
    resolvedMinutesAgo: 420,
  },

  // Saddar — pothole d-1 resolved (now-12h)
  {
    key: "saddar-d1-pothole",
    slug: "saddar",
    type: "pothole",
    status: "resolved",
    dayOffset: -1,
    hour: 15,
    minute: 10,
    note: "Large pothole holding water near the market entrance.",
    confirmations: 0,
    resolvedMinutesAgo: 720,
  },

  // Pakistan Chowk — pothole d0
  {
    key: "pakistan-chowk-d0-pothole",
    slug: "pakistan-chowk",
    type: "pothole",
    status: "new",
    dayOffset: 0,
    hour: 11,
    minute: 25,
    note: "Deep pothole on the turn, motorcycles swerving around it.",
    confirmations: 0,
  },

  // City Railway Colony — flood d-1 seen
  {
    key: "city-railway-d1-flood",
    slug: "city-railway-colony",
    type: "flood",
    status: "seen",
    dayOffset: -1,
    hour: 16,
    minute: 0,
    note: "Water collected under the bridge after rain.",
    confirmations: 0,
  },

  // DHA — got_water d0
  {
    key: "dha-d0-got",
    slug: "dha",
    type: "got_water",
    status: "new",
    dayOffset: 0,
    hour: 8,
    minute: 5,
    note: "Water arrived on schedule this morning.",
    confirmations: 0,
  },

  // Leaks — Kharadar new, Clifton in progress (dispatched)
  {
    key: "kharadar-d0-leak",
    slug: "kharadar",
    type: "leak",
    status: "new",
    dayOffset: 0,
    hour: 9,
    minute: 55,
    note: "Broken water main leaking on the corner, clean water running down the street.",
    confirmations: 0,
    ai: { label: "leak", confidence: 0.91, reason: "Water visibly leaking from a pipe onto the road.", urgency: "medium" },
  },
  {
    key: "clifton-d1-leak",
    slug: "clifton",
    type: "leak",
    status: "dispatched",
    dayOffset: -1,
    hour: 14,
    minute: 20,
    note: "Leaking main near the park, water wasting for hours.",
    confirmations: 0,
    eta_text: "Repair crew expected by this evening",
    admin_note: "Seen and escalated to the repair crew.",
    ai: { label: "leak", confidence: 0.88, reason: "Broken pipe with water flowing on the road.", urgency: "high" },
  },
];

/** Demo tanker queue rows (community demo queue — not official KWSC bookings). */
const SEED_TANKERS: SeedTanker[] = [
  {
    key: "clifton-done",
    slug: "clifton",
    status: "completed",
    hour: 7,
    minute: 0,
    note: "Morning delivery for the street tank.",
  },
  {
    key: "hijrat-ontheway",
    slug: "hijrat-colony",
    status: "dispatched",
    hour: 7,
    minute: 30,
    note: "Tanker left the filling point for our lane.",
  },
  {
    key: "lyari-queued",
    slug: "lyari",
    status: "queued",
    hour: 8,
    minute: 10,
    note: "Around 40 households, main street near the mosque.",
  },
  {
    key: "baldia-queued",
    slug: "baldia-town",
    status: "queued",
    hour: 8,
    minute: 25,
    note: "Second street, near the school gate.",
  },
];

function buildCreatedAt(dayOffset: number, hour: number, minute: number): Date {
  const dateStr = addDateDays(TODAY, dayOffset);
  const local = karachiLocalToDate(dateStr, hour, minute);
  if (dayOffset < 0) return local;
  const start = startOfKarachiDay(NOW);
  const earliest = start.getTime() + 60_000;
  const latest = NOW.getTime() - 2_000;
  return new Date(Math.min(Math.max(local.getTime(), earliest), latest));
}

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
  const areaBySlug = new Map(areaRows.map((a) => [a.slug, a]));

  // Reports
  const reportIdByKey = new Map<string, string>();
  const reportRows = SEED_REPORTS.map((r) => {
    const area = areaBySlug.get(r.slug);
    if (!area) throw new Error(`Unknown seed area ${r.slug}`);
    const id = detUuid(`report:${r.key}`);
    reportIdByKey.set(r.key, id);
    const reportDate = addDateDays(TODAY, r.dayOffset);
    const created = buildCreatedAt(r.dayOffset, r.hour, r.minute);
    const resolvedAt =
      typeof r.resolvedMinutesAgo === "number"
        ? new Date(NOW.getTime() - r.resolvedMinutesAgo * 60_000)
        : null;
    return {
      id,
      area_id: area.id,
      type: r.type,
      status: r.status,
      note: r.note,
      photo_url: null,
      ai_label: r.ai?.label ?? null,
      ai_confidence: r.ai?.confidence ?? null,
      ai_reason: r.ai?.reason ?? null,
      ai_urgency: r.ai?.urgency ?? null,
      lat: r.latOffset !== undefined ? Number((area.lat + r.latOffset).toFixed(4)) : null,
      lng: r.lngOffset !== undefined ? Number((area.lng + r.lngOffset).toFixed(4)) : null,
      device_id: detUuid(`seed-device:${r.key}`),
      admin_note: r.admin_note ?? null,
      eta_text: r.eta_text ?? null,
      report_date: reportDate,
      is_demo: true,
      created_at: created.toISOString(),
      updated_at: resolvedAt ? resolvedAt.toISOString() : created.toISOString(),
      resolved_at: resolvedAt ? resolvedAt.toISOString() : null,
    };
  });

  await rest("reports", {
    method: "POST",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify(reportRows),
  });

  // Confirmations (only for missed-water seed reports with count > 0)
  const confirmationRows: Array<Record<string, unknown>> = [];
  for (const r of SEED_REPORTS) {
    if (r.type !== "missed_water" || r.confirmations <= 0) continue;
    const reportId = reportIdByKey.get(r.key)!;
    const created = buildCreatedAt(r.dayOffset, r.hour, r.minute);
    for (let i = 0; i < r.confirmations; i++) {
      confirmationRows.push({
        id: detUuid(`confirmation:${r.key}:${i}`),
        report_id: reportId,
        device_id: detUuid(`seed-confirmer:${r.key}:${i}`),
        created_at: new Date(Math.min(created.getTime() + (i + 1) * 45_000, NOW.getTime() - 1_000)).toISOString(),
      });
    }
  }
  if (confirmationRows.length) {
    await rest("confirmations", {
      method: "POST",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify(confirmationRows),
    });
  }

  // Demo tanker queue
  const tankerRows = SEED_TANKERS.map((t) => {
    const area = areaBySlug.get(t.slug);
    if (!area) throw new Error(`Unknown seed tanker area ${t.slug}`);
    const created = buildCreatedAt(0, t.hour, t.minute);
    const later = Math.min(created.getTime() + 15 * 60_000, NOW.getTime() - 1_000);
    return {
      id: detUuid(`tanker:${t.key}`),
      device_id: detUuid(`seed-tanker-device:${t.key}`),
      area_id: area.id,
      note: t.note,
      status: t.status,
      is_demo: true,
      created_at: created.toISOString(),
      updated_at: t.status === "queued" ? created.toISOString() : new Date(later).toISOString(),
      dispatched_at:
        t.status === "dispatched" || t.status === "completed" ? new Date(later).toISOString() : null,
      completed_at: t.status === "completed" ? new Date(later).toISOString() : null,
    };
  });
  await rest("tanker_requests", {
    method: "POST",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify(tankerRows),
  });

  console.log(
    `Done. Areas: ${areaRows.length}, reports: ${reportRows.length}, confirmations: ${confirmationRows.length}, tankers: ${tankerRows.length}.`,
  );
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
