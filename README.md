# Pani Aya? (پانی آیا؟)

> **Paani Alert — did water arrive?** Report leaks, floods, missed water and potholes with a photo and location, track every report on a map as **new / in progress / fixed**, request a community water tanker and see your place in the queue, and escalate with Gemini-drafted complaint letters.

**Demo / community data — not official KWSC data. Not affiliated with KWSC or the Government of Sindh.**

---

## Why this exists

Karachi already has official complaint channels: the KWSC Unified App, OTS, helpline 1334 and one-window complaint centres. The missing piece is **accountability at the neighbourhood level**:

- Which areas have had no water for days?
- Are other residents seeing the same thing?
- Did a report get seen, dispatched or resolved?
- What can a resident send to KWSC when the tap stays dry?

**Pani Aya?** is an independent civic layer for those questions. Built for the **Paani Alert** task card at CodeStorm Hack Day Karachi 2026, it adds a community water tanker **request queue** (a demo queue — not an official KWSC tanker booking, approval or dispatch) and never submits complaints to KWSC on anyone's behalf.

## What is in the app

- **Bilingual public UI** — English and Urdu (`اردو`) with an RTL layout, persisted language toggle, Urdu area names and fonts.
- **One-tap reporting** — *Pani nahi aya* (missed water), *Pani aa gaya* (water arrived), **Leak**, **Flooding** and **Pothole** reports, each with a **required photo** and location.
- **Smart location** — browser geolocation, server-side Nominatim matching, nearest seeded area fallback, or manual area selection with an optional map pin.
- **Photo + Gemini urgency** — photos are client-compressed (≤1 MB / ≤1280 px) and uploaded to Supabase Storage; `POST /api/ai/triage` asks Gemini (vision) to suggest the report type and rate urgency as low / medium / high / critical. The resident still confirms the type; upload failure never blocks the report.
- **Map (`/map`)** — Leaflet + OpenStreetMap tiles showing **every report** as a pin coloured by public status — **New** (teal), **In progress** (amber, pulsing) or **Fixed** (green) — with a type icon, status filters (All / New / In progress / Fixed), type filter, report list with photos, popups and a clearly-labelled seasonal demo flood layer.
- **Tanker queue (`/tanker`)** — request a community water tanker for an area, see your place in the queue (`#1`, `#2`, …) and the live queue of queued / dispatched / completed requests; cancel your own active request. Labelled as a community demo queue, not an official KWSC booking.
- **Community confirmation** — anonymous residents confirm active missed-water reports; one confirmation per device per report.
- **Area pages (`/areas/[slug]`)** — streak, 7-day missed days, recent reports, admin ETA notes, confirm buttons, WhatsApp share and a Gemini complaint drafter.
- **Streak + heatmap** — pure, unit-tested Asia/Karachi logic; no heavy heatmap library.
- **Admin (`/admin`)** — password gate with a signed HttpOnly cookie, KPI cards, 7-day heat list, report queue with status updates for **all report types** (New → Seen → Dispatched → Resolved, in-progress ETA and admin note, AI type + urgency badges), and a tanker queue section to dispatch / complete / cancel requests.
- **Rain banner** — live Open-Meteo data with rule-based advice for the next 6 hours and a graceful fallback when weather is unavailable.
- **Gemini complaint letter** — formal, editable draft built from live area data, in English or Urdu, with a deterministic template fallback if Gemini fails.

All seeded records have `is_demo = true` and the UI labels them **Demo**. Reports from real usage are community reports, not official data.

## Screenshots

Captured from the running app under `docs/screenshots/`:

| Screen | File |
|---|---|
| Home — desktop | `docs/screenshots/home-desktop.png` |
| Home — mobile | `docs/screenshots/home-mobile.png` |
| Report — mobile | `docs/screenshots/report-mobile.png` |
| Map — desktop | `docs/screenshots/map-desktop.png` |
| Area page — desktop | `docs/screenshots/area-desktop.png` |
| Tanker queue — desktop | `docs/screenshots/tanker-desktop.png` |
| Admin dashboard — desktop | `docs/screenshots/admin-desktop.png` |
| Admin login — desktop | `docs/screenshots/admin-login-desktop.png` |

## Architecture

```mermaid
flowchart LR
  subgraph Browser["Browser (mobile-first)"]
    UI["Next.js App Router UI<br/>EN / UR · RTL"]
    Leaflet["Leaflet map<br/>client-only"]
    Device["localStorage<br/>device_id + language"]
  end

  subgraph Vercel["Vercel — Next.js server"]
    Pages["Server Components"]
    API["Route Handlers /api/*"]
    Auth["Admin gate<br/>jose signed cookie"]
    Gemini["Gemini helper<br/>primary → backup → fallback"]
    Weather["Weather helper<br/>Open-Meteo, 10–15 min cache"]
  end

  subgraph External["External services"]
    SupaDB[("Supabase Postgres<br/>RLS on, no public policies")]
    SupaStore[("Supabase Storage<br/>public bucket: reports")]
    Google["Google Gemini API"]
    OpenMeteo["Open-Meteo API"]
    Nominatim["Nominatim reverse geocoding"]
    WA["wa.me share link"]
  end

  UI --> Pages
  UI --> API
  UI --> Leaflet
  Leaflet --> Pages
  UI --> Device
  Pages --> SupaDB
  API --> SupaDB
  API --> Auth
  API --> SupaStore
  API --> Nominatim
  API --> Gemini
  Gemini --> Google
  Pages --> Weather
  API --> Weather
  Weather --> OpenMeteo
  UI --> WA
```

The Supabase secret key is **only** read by server code (`import 'server-only'`). There is no browser Supabase client and no public RLS policy.

```mermaid
sequenceDiagram
  actor Resident
  participant R as Report form (/report)
  participant API as POST /api/reports
  participant N as Nominatim
  participant S as Supabase
  participant G as Gemini (optional)

  Resident->>R: Choose type, location + required photo (+ optional note)
  R->>R: Compress to ≤1 MB / ≤1280 px
  R->>API: POST /api/ai/triage (photo)
  API->>G: Suggest type + urgency (suggestion only)
  G-->>API: {suggested_type, confidence, reason, urgency} or failure
  API-->>R: Suggestion + urgency banner; resident confirms/changes type
  R->>API: Submit report (type, area or lat/lng, note, photo, AI metadata)
  API->>S: Duplicate check (device, area, type, Asia/Karachi date)
  alt Duplicate exists
    S-->>API: Existing report
    API-->>R: Existing report + area streak
  else New report
    API->>N: Reverse geocode (if no area selected)
    N-->>API: Place or failure → nearest seeded area (Haversine)
    opt Photo upload succeeds
      API->>S: Upload to public bucket reports
    end
    API->>S: Insert report (AI metadata saved even if upload failed)
    API-->>R: Report + area streak
  end
```

```mermaid
sequenceDiagram
  actor Resident
  participant T as Tanker page (/tanker)
  participant API as /api/tankers
  participant S as Supabase

  Resident->>T: Pick area + optional note, request tanker
  T->>API: POST {device_id, area_slug, note}
  API->>S: Check active request for device
  alt Active request exists
    S-->>API: Existing queued/dispatched request
  else New request
    API->>S: Insert tanker_requests row (status = queued)
  end
  API-->>T: Queue snapshot + my request + my position
  Note over T,S: Community demo queue — not an official KWSC tanker booking. Admin can dispatch / complete / cancel from /admin.
```

## Quickstart

**Prerequisites:** Node.js 20+, npm, and a Supabase project. (Optional: Supabase CLI v2+ for remote migrations, or `psql`.)

```bash
npm install
cp .env.example .env   # if starting fresh — fill real values locally; never commit .env
```

### 1. Environment variables

| Variable | Required | Purpose |
|---|---|---|
| `NEXT_PUBLIC_APP_URL` | local | App origin, e.g. `http://localhost:3000` (Vercel uses request origin) |
| `NEXT_PUBLIC_SUPABASE_URL` | yes | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | optional | Present for project completeness; not used by server code |
| `SUPABASE_JWKS_URL` | optional | Present for project completeness; unused |
| `SUPABASE_SECRET_KEY` | yes | Server-only Supabase secret key (`sb_secret_…`) |
| `SUPABASE_SERVICE_ROLE_KEY` | fallback | Legacy fallback if `SUPABASE_SECRET_KEY` is absent |
| `SUPABASE_STORAGE_BUCKET` | yes | Public bucket for photos; expects `reports` |
| `SUPABASE_DB_URL` | optional | Direct Postgres connection string for `psql` migrations |
| `GEMINI_API_KEY` | yes | Primary Gemini key (server-side only) |
| `GEMINI_API_KEY_BACKUP` | optional | Tried if primary fails or hits quota |
| `GEMINI_MODEL` | yes | Gemini model, e.g. `gemini-3.5-flash` |
| `ADMIN_PASSWORD` | yes | Admin gate password |
| `ADMIN_SESSION_SECRET` | yes | HMAC secret for the admin cookie JWT (long random string) |
| `VERCEL_TOKEN` | optional | Only if deploying through the Vercel CLI |

> Never put a Supabase personal access token (`sbp_…`) in `SUPABASE_SECRET_KEY`. Use the project's secret API key.

### 2. Apply the database schema

The full DDL lives in [`supabase/migrations/0001_init.sql`](supabase/migrations/0001_init.sql) (base schema) and [`supabase/migrations/0002_paani_alert.sql`](supabase/migrations/0002_paani_alert.sql) (Paani Alert: `leak` report type, `ai_urgency`, `tanker_requests` queue table). Use **one** of:

```bash
# Option A — Supabase CLI logged in (no DB URL needed)
supabase db push --remote=<project-ref> --yes

# Option B — direct Postgres URL in .env
SUPABASE_DB_URL=... npm run db:migrate

# Option C — paste the file once into Supabase Dashboard → SQL Editor
```

Then create/verify the storage bucket `reports` as **public** (the app can also create it with the secret key; see `DECISIONS.md`).

### 3. Seed demo data

```bash
npm run db:seed    # upsert deterministic demo areas, reports, confirmations, tanker requests (dates relative to today, Asia/Karachi)
npm run db:reset   # clear reports/confirmations/tanker_requests/areas, then reseed fresh demo data
```

`db:reset` is safe for the demo. It preserves the schema.

### 4. Run locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Try [/report](http://localhost:3000/report), [/map](http://localhost:3000/map), [/tanker](http://localhost:3000/tanker) and [/admin](http://localhost:3000/admin).

### 5. Quality checks

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

## Admin login

1. Go to `/admin/login` (or click **Admin** in the header).
2. Enter the value of `ADMIN_PASSWORD` from your local `.env`. The password is never printed in docs or logs.
3. A 12-hour HttpOnly cookie `pani_aya_admin` is set, signed with `ADMIN_SESSION_SECRET` using `jose`.
4. Use **Logout** to clear it. Admin pages and status APIs require this cookie.
5. The dashboard updates report statuses (any report type can be Seen / Dispatched / Resolved with optional ETA + admin note) and manages the demo tanker queue (Dispatch / Complete / Cancel).

## API overview

| Method | Route | Notes |
|---|---|---|
| `GET` | `/api/areas` | Areas with streak, 7-day heat data, recent reports + confirmation counts |
| `GET` | `/api/areas/resolve?lat=&lng=` | Server-side area resolution (Nominatim → nearest seeded area) |
| `GET` | `/api/areas/[slug]` | Area detail, streak, 7-day counts, reports, ETA/admin notes |
| `POST` | `/api/reports` | Multipart report create with dedupe, area resolution, **required photo**; optional `ai_label`, `ai_confidence`, `ai_reason`, `ai_urgency` |
| `POST` | `/api/reports/[id]/confirm` | Anonymous confirmation; duplicate returns current state |
| `POST` | `/api/reports/[id]/status` | Admin only: status (any type can be dispatched), `admin_note`, `eta_text` |
| `GET` | `/api/tankers?device_id=` | Today's tanker queue + counts + my active request/position |
| `POST` | `/api/tankers` | Request a tanker for an area (`device_id`, `area_slug`, optional `note`); one active request per device |
| `POST` | `/api/tankers/[id]/cancel` | Device cancels its own queued/dispatched request |
| `POST` | `/api/tankers/[id]/status` | Admin only: `queued → dispatched → completed` or `cancelled` |
| `POST` | `/api/ai/triage` | Photo → Gemini type + urgency suggestion (never auto-publishes) |
| `POST` | `/api/ai/complaint` | Gemini complaint letter in EN/UR + deterministic fallback |
| `GET` | `/api/stats` | Home live stats |
| `GET` | `/api/weather` | Cached Open-Meteo forecast + advice |
| `POST` | `/api/admin/login` | Password login, sets signed cookie |
| `POST` | `/api/admin/logout` | Clears cookie |
| `GET` | `/api/admin/overview` | Admin only: fresh summaries, reports, stats and tanker queue for the dashboard |

## Project docs

- [`PRD.md`](PRD.md) — problem, evidence, users, stories, scope, demo narrative
- [`PLAN.md`](PLAN.md) — timeboxes, checklist, fallbacks
- [`TECH_STACK.md`](TECH_STACK.md) — stack, packages, setup, commands
- [`ARCHITECTURE.md`](ARCHITECTURE.md) — pages, APIs, request flow, server-only boundary
- [`DATA_MODEL.md`](DATA_MODEL.md) — schema, enums, streaks, heatmap, privacy
- [`DESIGN.md`](DESIGN.md) — tokens, type, components, RTL rules, accessibility
- [`DEMO_SCRIPT.md`](DEMO_SCRIPT.md) — 3-minute click-by-click demo
- [`AGENTS.md`](AGENTS.md) — conventions, commands, guardrails
- [`DECISIONS.md`](DECISIONS.md) — decisions and build log

## Sources

Evidence used in the PRD (accessed 24 Dec 2026):

- [Energy Update — Karachi receives just 10 MGD against 25 MGD demand in several localities](https://www.energyupdate.com.pk/karachi-receives-just-10-mgd-against-25-mgd-water-demand-in-several-localities/)
- [Dawn — K.W.S.C.: Karachi's Water, Somebody's Cash](https://www.dawn.com/news/2048149)
- [Dawn — Opposition in Sindh Assembly flags water theft, supply failures across Karachi](https://www.dawn.com/news/2052900/opposition-in-sindh-assembly-flags-water-theft-supply-failures-across-karachi)
- [Dawn — KWSC launches app to book water tankers, lodge complaints](https://www.dawn.com/news/1971070)
- [Dawn — One-window facility for Karachi's water-related complaints opens](https://www.dawn.com/news/2048659)
- [Dawn — Karachiites in for price shock as KWSC set to hike bowser charges](https://www.dawn.com/news/2012051)
- [Express Tribune — Monsoon flood risk looms over Karachi](https://tribune.com.pk/story/2619715/monsoon-flood-risk-looms-over-karachi)
- [Google Play — KWSC Unified App](https://play.google.com/store/apps/details?id=pk.gov.kwsc.kwsc_digital&hl=en)
- [Google Play — KWSC OTS](https://play.google.com/store/apps/details?id=com.hta.kwsb.ots&hl=en)

## Disclaimer

Pani Aya? / Paani Alert is an independent hackathon prototype built for CodeStorm Hack Day Karachi 2026 (Task 1 of 6: Water and rain). It uses demo and community-submitted data, is **not** official KWSC data, and is **not affiliated with or endorsed by KWSC, the Government of Sindh, or any government body**. No complaint is submitted to any authority by this app. The tanker queue is a community demo request queue — it does not book, approve or dispatch an official KWSC tanker. AI-generated text, labels and urgency ratings are suggestions/drafts and can be wrong.
