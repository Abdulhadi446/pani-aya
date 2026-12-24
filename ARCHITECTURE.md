# Architecture — Pani Aya? / Paani Alert

## High-level

- **Next.js App Router** on Vercel. Server Components fetch live data directly through server-only Supabase helpers; client components handle interactivity (Leaflet, report form, tanker queue, admin controls, language toggle).
- **Route handlers** under `src/app/api/**` expose JSON/multipart APIs. All validation with zod.
- **Server-only boundary:** `src/lib/supabase/server.ts` imports `server-only` and reads `SUPABASE_SECRET_KEY` (fallback `SUPABASE_SERVICE_ROLE_KEY`). No secret key or browser Supabase client is shipped to the browser. Scripts use plain `fetch` against the REST API with the secret key.
- **RLS:** enabled on `areas`, `reports`, `confirmations`, `tanker_requests`; no anon/authenticated policies; privileges revoked from `anon`/`authenticated`. Only the server secret key accesses data.
- **i18n:** `src/lib/dictionary.ts` holds every EN/UR string (`useDict()` on the client, `getServerLang()` in `src/lib/server/lang.ts` for server components); language is stored in cookie `pani_aya_lang` + localStorage. Root layout sets `<html lang dir>`.
- **Admin auth:** `/api/admin/login` compares `ADMIN_PASSWORD` timing-safely, signs a 12h JWT with `ADMIN_SESSION_SECRET` via `jose`, sets HttpOnly `pani_aya_admin` cookie (`SameSite=Lax`, `Secure` in production, path `/`). There is no `middleware.ts` in Next 16: `/admin` is guarded in its server page, and every admin API handler calls `isAdminAuthenticated()` from `src/lib/auth.ts`. Logout deletes the cookie.
- **Leaflet:** `src/components/map/leaflet-map.tsx` is loaded with `next/dynamic(..., { ssr: false })` from a client component; imports Leaflet CSS, uses OpenStreetMap tiles. Every report is a status-coloured pin (new / in progress / fixed) with a type icon; the seasonal demo layer overlays labelled hotspots.
- **AI helper:** `src/lib/server/ai.ts` centralises `@google/genai` calls: tries `GEMINI_API_KEY`, then `GEMINI_API_KEY_BACKUP`, with client-level timeout (45s complaint, 40s triage), never logging keys. Complaint falls back to the deterministic bilingual template in the same module; triage returns `{ ok: false }` on failure and the client hides the suggestion. Triage suggests both `suggested_type` and `urgency`.
- **Weather helper:** `src/lib/server/weather.ts` calls Open-Meteo with 10 min caching; advice computed from the next 6 hours; failures return `{ available: false }`.
- **Tankers:** `src/lib/server/tankers.ts` reads `tanker_requests`, derives 1-based positions for `queued` rows by `created_at`, and builds `{ today, queue, mine, counts }`. `/tanker` polls `/api/tankers?device_id=…` every 15s. Owner cancel uses `/api/tankers/[id]/cancel`; admin transitions (dispatch/complete/cancel) use `/api/tankers/[id]/status`. Clearly labelled a community demo queue, not official KWSC booking.
- **Origin handling:** server code derives app origin from `NEXT_PUBLIC_APP_URL` or request headers; client share uses `window.location.origin`.

## Pages

| Route | Rendering | Contents |
|---|---|---|
| `/` | Server Component | Hero, rain banner, live stats, 3-step how it works, tanker teaser, CTAs, footer disclaimer |
| `/map` | Server + client map | Leaflet map with every report pinned by status, status/type filters, legend, seasonal demo layer toggle, report list |
| `/report` | Client form + server initial areas | Type tiles (leak, flood, missed water, got water, pothole), geolocation/manual area/optional pin, required photo + Gemini triage (type + urgency suggestion), note, success state |
| `/areas/[slug]` | Server Component (dynamic) | Area header, streak, 7-day missed count, reports list, confirm buttons, ETA/admin note, complaint drafter, WhatsApp share |
| `/tanker` | Server + client queue | Community tanker request form, your position, active/history queue, cancel own request |
| `/admin/login` | Client form | Password gate |
| `/admin` | Server page + client dashboard | KPIs, heat list, tanker requests admin (dispatch/complete/cancel), report queue, status + ETA/admin note editing, AI urgency badges, logout |

## API routes

| Method | Route | Auth | Behaviour |
|---|---|---|---|
| GET | `/api/areas` | public | Areas + streak + 7-day counts + report data for map/list |
| GET | `/api/areas/resolve?lat&lng` | public | Reverse geocode via Nominatim (timeout) → matched/nearest seeded area; returns area + rounded coords |
| GET | `/api/areas/[slug]` | public | Area detail, streak, last 7 days, reports with confirmation counts, admin ETA/notes |
| POST | `/api/reports` | public, rate-limited | Multipart/form-data: required `photo` (jpeg/png/webp ≤2 MB), `type`, `device_id`, `area_slug` or `lat/lng`, `note?`, optional `ai_label`/`ai_confidence`/`ai_reason`/`ai_urgency` suggestion fields. Validates, resolves area (nearest fallback), dedupes `(device_id, area_id, type, report_date)` via lookup + unique index, uploads photo to Storage (failure non-fatal), inserts, returns report + area + `duplicate` flag |
| POST | `/api/reports/[id]/confirm` | public, rate-limited | JSON `{ device_id }`; only active `missed_water` reports; one confirmation per device per report (idempotent) |
| POST | `/api/reports/[id]/status` | admin cookie | JSON `{ status, eta_text?, admin_note? }`; any report type can be dispatched/seen/resolved; sets `resolved_at` when resolved; updates `updated_at` |
| POST | `/api/ai/complaint` | public, rate-limited | JSON `{ slug, language, note? }`; loads live area stats; tries Gemini, falls back to template; returns `{ subject, body, source, language }` |
| POST | `/api/ai/triage` | public, rate-limited | Multipart `photo` (jpeg/png/webp ≤2 MB); Gemini vision returns `{ ok, suggested_type, confidence, reason, urgency }`; failure returns `{ ok: false }` with `urgency: null` |
| GET | `/api/tankers?device_id=` | public | Today's tanker queue + your active request + counts (`queued`/`dispatched`/`completed`) |
| POST | `/api/tankers` | public, rate-limited | JSON `{ device_id, area_slug, note? }`; one active request per device (returns existing request if active); assigns queue position |
| POST | `/api/tankers/[id]/cancel` | device-owned | JSON `{ device_id }`; cancels own queued/dispatched request |
| POST | `/api/tankers/[id]/status` | admin cookie | JSON `{ status }`; transitions queued→dispatched, dispatched→completed/cancelled, queued→cancelled; returns fresh queue |
| GET | `/api/stats` | public | Reports today, areas with missed water today, longest active streak |
| GET | `/api/weather` | public | Cached Open-Meteo-derived `{ available, temperature, rain_now, max_probability, total_precip, level, fetched_at }` |
| POST | `/api/admin/login` | public, rate-limited | JSON `{ password }`; timing-safe compare; sets admin cookie |
| POST | `/api/admin/logout` | public | Clears admin cookie |
| GET | `/api/admin/overview` | admin cookie | Fresh summaries, reports, stats and tankers for the dashboard |

Rate limiting is a simple in-memory per-IP/per-key bucket (`src/lib/rate-limit.ts`); DB unique constraints are the real dedupe guard. Route handlers run on the Node runtime.

## Request flows

```mermaid
flowchart TD
  A[Report form /report] -->|photo required| T[POST /api/ai/triage]
  T --> G[Gemini vision]
  G -->|type + urgency suggestion only| A
  A -->|submit multipart: photo, type, area/coords, note, AI suggestion| R[POST /api/reports]
  R --> V[zod validate + device_id + required photo]
  V --> A2{area_slug or lat/lng?}
  A2 -- area_slug --> DB[(Supabase Postgres)]
  A2 -- lat/lng --> N[Nominatim reverse geocode]
  N -- success/mapped --> DB
  N -- fail --> H[Nearest seeded area Haversine] --> DB
  R --> D{Existing report device+area+type+Karachi date?}
  D -- yes --> E[Return existing report]
  D -- no --> S[Upload photo to Storage bucket reports; failure non-fatal]
  S --> I[Insert report + AI suggestion fields]
  I --> OK[Return report + area + duplicate false]
```

```mermaid
sequenceDiagram
  actor Resident
  participant Tank as /tanker
  participant TA as /api/tankers
  participant AdminUI as /admin
  participant AS as /api/tankers/:id/status
  participant DB as Supabase

  Resident->>Tank: Pick area + note, request tanker
  Tank->>TA: POST {device_id, area_slug, note}
  TA->>DB: Insert queued request
  TA-->>Tank: Queue + your position
  Tank->>TA: poll GET ?device_id every 15s
  AdminUI->>AS: status=dispatched / completed / cancelled
  AS->>DB: update status + timestamps
  DB-->>Tank: next poll shows updated position/status
```

## Directory sketch

```
src/
  app/
    layout.tsx, globals.css, page.tsx
    map/page.tsx, report/page.tsx, areas/[slug]/page.tsx, tanker/page.tsx
    admin/login/page.tsx, admin/page.tsx
    api/**/route.ts
  components/
    admin/ (admin-dashboard.tsx, login-form.tsx)
    area/ (area-view.tsx, complaint-drafter.tsx)
    map/ (map-explorer.tsx, leaflet-map.tsx, pin-map.tsx, pin-leaflet.tsx)
    report/ (report-form.tsx)
    tanker/ (tanker-view.tsx)
    top-level: header, footer, badges, day-strip, weather-banner, dictionary-provider, language-toggle, home-sticky-cta
  lib/
    supabase/server.ts
    server/{ai,areas,lang,resolve,tankers,weather}.ts
    client/{device,image}.ts
    dictionary.ts, dates.ts, auth.ts, api.ts, areas.ts, streak.ts, heatmap.ts
    weather.ts, rate-limit.ts, share.ts, types.ts
scripts/
  seed.ts, migrate.mjs
supabase/migrations/0001_init.sql, 0002_paani_alert.sql
tests/ (vitest pure logic tests)
```
