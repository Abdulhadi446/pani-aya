/**
 * End-to-end API and page smoke check for Pani Aya? / Paani Alert.
 *
 * Usage:
 *   npm run smoke                                    # tests http://127.0.0.1:3000
 *   SMOKE_BASE_URL=https://your-app.vercel.app npm run smoke
 *
 * Creates one temporary tanker request with a random smoke device ID and
 * cancels it immediately afterwards so the active queue stays clean.
 */
import { randomUUID } from "node:crypto";

const BASE = (process.env.SMOKE_BASE_URL ?? "http://127.0.0.1:3000").replace(/\/$/, "");
const DEVICE_ID = `smoke-${randomUUID()}`;

function assert(cond, msg) {
  if (!cond) {
    throw new Error(`SMOKE FAIL: ${msg}`);
  }
}

async function checkPage(path) {
  const res = await fetch(`${BASE}${path}`, { redirect: "manual" });
  assert(res.status === 200, `${path} returned ${res.status}`);
  console.log(`ok  page ${path} (${res.status})`);
}

async function checkJson(path, init) {
  const res = await fetch(`${BASE}${path}`, init);
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error(`SMOKE FAIL: ${path} did not return JSON (${res.status}): ${text.slice(0, 120)}`);
  }
  return { res, json };
}

async function main() {
  console.log(`Running smoke check against ${BASE}`);

  // 1. Public pages
  for (const path of ["/", "/map", "/report", "/tanker", "/areas/lyari", "/admin/login"]) {
    await checkPage(path);
  }

  // 2. Public read APIs
  const areas = await checkJson("/api/areas");
  assert(areas.res.status === 200 && Array.isArray(areas.json.areas) && areas.json.areas.length >= 1, "GET /api/areas");
  assert(Array.isArray(areas.json.reports), "GET /api/areas reports array");
  console.log(`ok  GET /api/areas (areas=${areas.json.areas.length}, reports=${areas.json.reports.length})`);

  const stats = await checkJson("/api/stats");
  assert(stats.res.status === 200 && typeof stats.json.stats?.reports_today === "number", "GET /api/stats");
  console.log(`ok  GET /api/stats (reports_today=${stats.json.stats.reports_today})`);

  const weather = await checkJson("/api/weather");
  assert(weather.res.status === 200 && typeof weather.json.weather?.available === "boolean", "GET /api/weather");
  console.log(`ok  GET /api/weather (available=${weather.json.weather.available})`);

  // 3. Admin guard (must reject unauthenticated requests)
  const adminOverview = await checkJson("/api/admin/overview");
  assert(adminOverview.res.status === 401, `GET /api/admin/overview expected 401, got ${adminOverview.res.status}`);
  console.log("ok  GET /api/admin/overview unauthenticated -> 401");

  // 4. Report required-photo validation
  const form = new FormData();
  form.set("type", "leak");
  form.set("area_slug", areas.json.areas[0].slug);
  form.set("device_id", DEVICE_ID);
  form.set("note", "Smoke validation without photo");
  const noPhoto = await checkJson("/api/reports", { method: "POST", body: form });
  assert(
    noPhoto.res.status === 400 && noPhoto.json.error === "photo_required",
    `POST /api/reports without photo expected 400 photo_required, got ${noPhoto.res.status} ${JSON.stringify(noPhoto.json)}`,
  );
  console.log("ok  POST /api/reports without photo -> 400 photo_required");

  // 5. Tanker queue create -> position -> cancel round-trip
  const areaSlug = areas.json.areas[0].slug;
  const createTanker = await checkJson("/api/tankers", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      area_slug: areaSlug,
      device_id: DEVICE_ID,
      note: "Automated smoke check",
    }),
  });
  assert(
    createTanker.res.status === 201 && createTanker.json.mine?.id,
    `POST /api/tankers expected 201 with mine.id, got ${createTanker.res.status} ${JSON.stringify(createTanker.json)}`,
  );
  const requestId = createTanker.json.mine.id;
  console.log(`ok  POST /api/tankers -> 201 (position=${createTanker.json.mine.position})`);

  const getTankers = await checkJson(`/api/tankers?device_id=${encodeURIComponent(DEVICE_ID)}`);
  assert(
    getTankers.res.status === 200 && getTankers.json.mine?.id === requestId,
    "GET /api/tankers should return mine matching created request",
  );
  assert(typeof getTankers.json.mine.position === "number", "GET /api/tankers mine.position should be numeric");
  console.log(`ok  GET /api/tankers mine.position=${getTankers.json.mine.position}`);

  const cancelTanker = await checkJson(`/api/tankers/${encodeURIComponent(requestId)}/cancel`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ device_id: DEVICE_ID }),
  });
  assert(
    cancelTanker.res.status === 200 &&
      cancelTanker.json.ok === true &&
      cancelTanker.json.mine?.status === "cancelled" &&
      cancelTanker.json.mine?.position === null,
    `POST /api/tankers/${requestId}/cancel failed: ${cancelTanker.res.status} ${JSON.stringify(cancelTanker.json)}`,
  );
  console.log("ok  POST /api/tankers/[id]/cancel -> 200 (status=cancelled, position=null)");

  console.log("All smoke checks passed.");
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
