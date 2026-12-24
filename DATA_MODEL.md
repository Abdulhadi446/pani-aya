# Data Model — Pani Aya?

All DDL lives in `supabase/migrations/0001_init.sql` (base schema) and `supabase/migrations/0002_paani_alert.sql` (Paani Alert additions: leak type, `ai_urgency`, `tanker_requests`).

## Enums (CHECK constraints)

- `reports.type`: `leak` | `flood` | `missed_water` | `got_water` | `pothole`
- `reports.status`: `new` | `seen` | `dispatched` | `resolved`
- Public map state is derived from internal status: `new` → **New**; `seen` or `dispatched` → **In progress**; `resolved` → **Fixed**. Any report type may be dispatched.
- `reports.ai_urgency`: `low` | `medium` | `high` | `critical` (nullable, Gemini suggestion).
- `tanker_requests.status`: `queued` | `dispatched` | `completed` | `cancelled`.
- All report dates are **Asia/Karachi** calendar dates (`report_date date`), so a report near midnight UTC still belongs to the Karachi day.

## Tables

### `areas`
| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK default `gen_random_uuid()` | |
| `slug` | text unique not null | e.g. `lyari` |
| `name_en` | text not null | English name |
| `name_ur` | text not null | Urdu name |
| `lat`, `lng` | double precision not null | approximate neighbourhood centre |
| `is_demo` | boolean not null default false | seeded areas are demo |
| `created_at` | timestamptz not null default now() | |

### `reports`
| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK default `gen_random_uuid()` | |
| `area_id` | uuid not null references `areas(id)` | |
| `type` | text not null check | see enum |
| `status` | text not null default `'new'` check | see enum |
| `note` | text check `char_length(note) <= 280` | optional, no PII requested |
| `photo_url` | text | public Storage URL if uploaded |
| `ai_label` | text | optional suggestion label stored for audit |
| `ai_confidence` | numeric check 0–1 | optional |
| `ai_reason` | text | optional |
| `ai_urgency` | text check | optional Gemini urgency suggestion (low/medium/high/critical) |
| `lat`, `lng` | double precision | optional pin, rounded to 4 decimals |
| `device_id` | text not null | anonymous random UUID in localStorage |
| `admin_note` | text | admin-only free text (publicly displayed only if admin chooses to add; keep non-PII) |
| `eta_text` | text | e.g. "Tanker expected 6–8 PM" |
| `report_date` | date not null default `(now() at time zone 'Asia/Karachi')::date` | |
| `is_demo` | boolean not null default false | seeded = true |
| `created_at` | timestamptz not null default now() | |
| `updated_at` | timestamptz not null default now() | bumped on admin update |
| `resolved_at` | timestamptz | set when status becomes resolved |

Indexes / constraints:
- unique index `reports_dedupe_idx` on `(device_id, area_id, type, report_date)` — one report per device, area, type, Karachi day.
- indexes on `(area_id, report_date)`, `(status)`, `(created_at)`.
- `updated_at` maintained by trigger or explicit update in route.

### `confirmations`
| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK default `gen_random_uuid()` | |
| `report_id` | uuid not null references `reports(id)` on delete cascade | |
| `device_id` | text not null | anonymous UUID |
| `created_at` | timestamptz not null default now() | |
| unique | `(report_id, device_id)` | one confirmation per device per report |

### `tanker_requests` (community demo queue)
| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK default `gen_random_uuid()` | |
| `device_id` | text not null | anonymous device; one active request per device |
| `area_id` | uuid not null references `areas(id)` on delete cascade | |
| `note` | text check `char_length(note) <= 280` | optional, no PII |
| `status` | text not null default `'queued'` check | `queued` / `dispatched` / `completed` / `cancelled` |
| `is_demo` | boolean not null default false | seeded demo rows = true |
| `created_at`, `updated_at` | timestamptz not null default now() | `updated_at` trigger |
| `dispatched_at`, `completed_at` | timestamptz | set by admin status changes |

Indexes: unique partial index `tanker_one_active_per_device_idx` on `(device_id)` where `status in ('queued','dispatched')`; `(status, created_at)`; `(area_id)`.

Queue position = 1-based order among `queued` rows by `created_at` ascending. The `/tanker` page shows active requests plus today's completed/cancelled requests; admins can dispatch, complete or cancel.

## RLS and privileges

- `alter table ... enable row level security` on `areas`, `reports`, `confirmations`, `tanker_requests`.
- No policies for `anon` or `authenticated`.
- `revoke all on areas, reports, confirmations, tanker_requests from anon, authenticated;`
- Server uses the secret key; all access is through Next.js server code/API routes.

## Streak definition (authoritative)

Computed in a pure function from a set/map of dates that have reports for the area, using Asia/Karachi calendar dates:

1. If **today** (Asia/Karachi) has any `got_water` report → streak = **0**.
2. Otherwise, choose start day: **today** if today has ≥1 `missed_water`, else **yesterday** (if yesterday did not have a missed day, the streak is 0).
3. Count backwards day by day from the start day. A day counts toward the streak if it has **≥1 `missed_water` report AND no `got_water` report**. Stop at the first day that fails this condition or before the earliest data.
4. Multiple missed-water reports on the same day count once.
5. `resolved` status does not erase history; the reports remain for the day. Admin status is a response indicator, not a water-arrival indicator. Only a `got_water` report breaks the streak.

Edge examples:
- Today got_water + missed_water → 0 (water arrived today).
- Today only missed_water; yesterday got_water → 1.
- No report today; missed yesterday and day before, no got_water → 2.
- No report today or yesterday → 0.

## 7-day heatmap definition

- Window: last 7 Karachi dates ending **today** (today − 6 … today).
- Value per area = count of `missed_water` reports in that window (all statuses, including resolved; based on community reports).
- UI labels it "based on community reports" / Urdu equivalent.
- No heavy heatmap library: map markers are scaled/coloured by active missed reports/streak; admin shows a sorted table/list of areas by missed-water count in the last 7 days.

## Active missed-water report

- `type = 'missed_water'` AND `status <> 'resolved'`.
- Only active missed-water reports are confirmable; `resolved` reports cannot be confirmed (API returns a clear error/state).
- KPI "active missed-water reports" uses this definition.
- KPI "resolved in last 24h" = reports with `status = 'resolved'` and `resolved_at >= now() - interval '24 hours'`.
- KPI "areas with missed water today" = distinct areas having a `missed_water` report with `report_date = today` (and not superseded by got_water? keep simple, count areas with missed today per requirement; document that streak still breaks on got_water).

## Seeding rules

- `npm run db:seed` upserts deterministic areas/reports/confirmations; `npm run db:reset` first deletes confirmations, reports, areas then reseeds.
- 12 real Karachi areas: Lyari (لیاری), Baldia Town (بلدیہ ٹاؤن), Mauripur (ماڑی پور), Kharadar (کھارادر), Hijrat Colony (ہجرت کالونی), Saddar (صدر), Lines Area (لائنز ایریا), Gizri (گزری), Clifton (کلفٹن), DHA (ڈی ایچ اے), Pakistan Chowk (پاکستان چوک), City Railway Colony (سٹی ریلوے کالونی).
- 22 demo reports with `is_demo = true` distributed across all 12 areas (includes 2 leak reports: Kharadar new, Clifton dispatched; Lines Area flood d−2 dispatched):
  - Lyari: missed on d−4..d0 (streak 5; latest seen/dispatched with ETA "Tanker expected 6–8 PM"; some earlier reports resolved/seen).
  - Baldia Town: missed d−1, d0 (streak 2).
  - Hijrat Colony: missed d−1, d0 (streak 2).
  - Lines Area: missed d−1 + flood d−2 (streak 1).
  - Mauripur: missed d−2 resolved (with `resolved_at` recent) + got_water d0.
  - Kharadar: got_water d0. Clifton: got_water d0. DHA: got_water d0.
  - Gizri: got_water d−1 resolved (recent resolved_at). Saddar: pothole d−1 resolved. Pakistan Chowk: pothole d0. City Railway Colony: flood d−1 seen.
- Confirmations: 3–12 seeded confirmations on popular missed reports, deterministic seed device UUIDs (66 total).
- Demo tanker queue (4 rows, `is_demo = true`): Clifton completed, Hijrat Colony dispatched, Lyari queued (#1), Baldia Town queued (#2).
- All timestamps relative to seed run day in Asia/Karachi: reports "today" have `created_at` clamped between start of today Karachi and `now()`; past days use fixed times (e.g. 10:00–18:00 PKT) scaled to actual day. `resolved_at` for 3 resolved reports = now−3h, now−7h, now−12h so KPI resolved-24h > 0.
- Deterministic UUIDs via sha256 of stable seed keys for areas/reports/confirmations/devices; only dates/times depend on run day.

## Seasonal demo flood hotspots

3–4 seasonal pins around known waterlogging locations (e.g. Nursery, NIPA Chowrangi, Karsaz, Saddar/Kharadar), stored as clearly labelled constant demo overlay data (not reports in the DB, or seeded demo reports marked `is_demo`). Map layer is togglable and labelled "Seasonal demo hotspots — off-season (December) illustration, not live flood data". Candidate flood reports seeded (Lines Area d−2, City Railway Colony d−1) remain normal clearly-demo reports.

## Privacy

- `device_id` is a random UUID generated in browser `localStorage`; it is not an account and is not linked to identity.
- No names, phone numbers, CNICs or addresses are collected; the note field asks residents not to include personal information.
- Coordinates from geolocation are rounded to 4 decimals (~11 m) before storage; mapping/area resolution happens server-side.
- Do not log notes, device IDs or keys. No PII in demo data.
- `admin_note` and `eta_text` are displayed publicly on area pages — admins should not put personal data there; UI hints this.
