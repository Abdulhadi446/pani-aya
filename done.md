# Pani Aya? / Paani Alert — handoff (`done.md`)

Last updated: 2026-12-25 (Asia/Karachi). Project: `/home/abdulhadi/Projects/pani-aya` (Next.js 16.5.3 App Router, TypeScript strict, Tailwind v4, Supabase, Leaflet, Gemini, jose). Repo is on `main`.

## What’s done

### Product / task-card requirements (implemented)
- **Report a problem with photo + location (required):** `/report` supports 5 types — `leak`, `flood`, `missed_water`, `got_water`, `pothole`. Photo is required (JPEG/PNG/WebP, client-compressed to <=1 MB / <=1280px). Location via browser geolocation + server resolve (Nominatim) / nearest seeded area fallback, or manual area + optional map pin. Photo upload failure does **not** block saving the report. Dedupe key: `(device_id, area_id, type, report_date)` (Asia/Karachi).
- **Map shows every report as New / In progress / Fixed:** `/map` renders every report pin colored by public status (`new`, `in_progress` = seen/dispatched, `fixed` = resolved), with type icons, status/type filters, popups, report list, and clearly-labelled seasonal demo hotspot layer.
- **Tanker request + queue position:** `/tanker` is a community demo request queue (not official KWSC booking/dispatch). Device can create one active request (queued/dispatched), see position in queue, see dispatched/completed state, and cancel own request. Admin can dispatch/complete/cancel requests.
- **Bonus — Gemini photo triage + urgency:** `POST /api/ai/triage` returns suggestion `{suggested_type, confidence, reason, urgency}` (low/medium/high/critical). Suggestion only; resident confirms type. Urgency stored as `ai_urgency` and shown on success/admin/report UI. Fallback hides suggestion on failure/unknown.
- **Existing Pani Aya features retained:** bilingual EN/UR (`pani_aya_lang` cookie + localStorage, RTL for Urdu), area pages with streak + 7-day strip + confirmations + ETA + Gemini complaint drafter (EN/UR, editable, WhatsApp share), admin dashboard (password + signed HttpOnly cookie `pani_aya_admin`, 12h jose) with KPIs/queue/status updates/ETA/admin notes, rain banner (Open-Meteo), seeded demo data labelled Demo.

### Backend / data
- Supabase project ref: `xyavfdanladsgqlvavpu` (remote). Migrations applied:
  - `supabase/migrations/0001_init.sql` — base schema (areas, reports, confirmations, RLS/revokes, indexes, updated_at trigger).
  - `supabase/migrations/0002_paani_alert.sql` — adds `leak` type, `reports.ai_urgency`, removes missed-water-only dispatch constraint, adds `tanker_requests` table + RLS/revoke/indexes/trigger.
- Public storage bucket: `reports`.
- RLS enabled on all tables; no anon/authenticated policies; server uses `SUPABASE_SECRET_KEY` (or fallback `SUPABASE_SERVICE_ROLE_KEY`).
- Seed (`scripts/seed.ts`): deterministic demo data relative to Asia/Karachi “today”. Latest reset result: **Areas: 12, reports: 22, confirmations: 66, tankers: 4**.

### API routes (all implemented)
- Public: `GET /api/areas`, `GET /api/areas/resolve?lat=&lng=`, `GET /api/areas/[slug]`, `POST /api/reports` (multipart, photo required, optional AI metadata), `POST /api/reports/[id]/confirm`, `POST /api/ai/triage`, `POST /api/ai/complaint`, `GET /api/stats`, `GET /api/weather`, `GET /api/tankers?device_id=`, `POST /api/tankers`, `POST /api/tankers/[id]/cancel` (device-owned).
- Admin: `POST /api/admin/login`, `POST /api/admin/logout`, `GET /api/admin/overview` (includes tankers), `POST /api/reports/[id]/status` (any report type can be dispatched), `POST /api/tankers/[id]/status`.

### UI/pages
- `/` home (live stats, weather banner, how-it-works, tanker CTA/teaser, report CTA)
- `/map` status/type-filtered report map + list
- `/report` report form (photo required, Gemini triage/urgency suggestion, duplicate handling)
- `/areas/[slug]` area detail (streak, 7-day strip, reports, confirm, ETA, complaint drafter/share)
- `/tanker` tanker queue + request/position/cancel
- `/admin/login`, `/admin` dashboard (report status/ETA/admin notes, tanker queue actions)

### Verification completed
- `npm run lint` ✅ (exit 0)
- `npm run typecheck` ✅ (exit 0)
- `npm test` ✅ (4 files, 31 tests passed) — includes `tests/paani-alert.test.ts`
- `npm run build` ✅ (Next.js 16.5.3 production build)
- `npm run smoke` ✅ (`scripts/smoke.mjs` checks pages, API reads, unauth admin 401, photo-required 400, tanker create/position/cancel round-trip)
- Gemini photo triage verified with realistic Karachi broken-pipe photo (`leak`, confidence `0.95`, urgency `high`).
- Screenshots refreshed: `docs/screenshots/map-desktop.png` (clean 22 demo reports) and `docs/screenshots/report-desktop.png` (clean saved state with uploaded leak photo + `High` urgency badge).
- Map popup urgency badge color-coded to match `UrgencyBadge`; report list EN/UR area name spacing tightened.
- Demo DB reset cleanly (`npm run db:reset` → 12 areas, 22 reports, 66 confirmations, 4 tankers).
- Screenshots in `docs/screenshots/`: `home-desktop.png`, `home-mobile.png`, `report-mobile.png`, `report-desktop.png`, `map-desktop.png`, `map-desktop-2.png`, `area-desktop.png`, `tanker-desktop.png`, `admin-desktop.png`, `admin-login-desktop.png`.

### Docs updated
- `README.md`, `PRD.md`, `PLAN.md`, `TECH_STACK.md`, `ARCHITECTURE.md`, `DATA_MODEL.md`, `DESIGN.md`, `DEMO_SCRIPT.md`, `AGENTS.md`, `DECISIONS.md`, `knowledge.md`, `.env.example`.
- Stale doc/code-path references fixed (no `middleware.ts`; i18n is `src/lib/dictionary.ts` + `src/lib/server/lang.ts`; auth is `src/lib/auth.ts`; dates `src/lib/dates.ts`; AI `src/lib/server/ai.ts`; seed is `scripts/seed.ts`).

## Important implementation notes / caveats
- Initial commit `78a2d4d` (`Build Paani Alert water reporting app`) is created on `main`.
- **Do not commit secrets.** `.env` and `.env.*` (including `.env.local`) are ignored; never stage `.env*` except `.env.example`. Also do not stage `.freebuff/`, `.vscode/`, `.playwright-mcp/`, `.vercel/`.
- **Tanker queue is a community demo**, not official KWSC booking/dispatch/approval. Keep this wording in UI/docs.
- **Gemini triage can return unknown/fallback** for unclear images; UI hides suggestion in that case (expected). Complaint/triage have non-AI fallbacks.
- **`/api/tankers/[id]/cancel` returns a flattened payload** (`{ ok, ...queuePayload }`) with `mine.status = "cancelled"` and `mine.position = null`; admin status route returns `{ ok, queue: payload }` to match admin dashboard.
- Vercel project `thetrillioniaracademy-8634/pani-aya` was deployed to `https://pani-aya.vercel.app` before the user asked to hold off on Vercel and create the GitHub repo instead. Do not push further Vercel changes unless asked.
- Dev server may be running on port 3000 (`/tmp/opencode/dev4.log` from earlier). Stop it if needed.

## What’s supposed to be done from now on (pickup checklist)

### 1) Create the initial git commit (required)
1. Confirm no secrets are staged:
   - `git status --short`
   - `git add .env.example .gitignore AGENTS.md ARCHITECTURE.md DATA_MODEL.md DECISIONS.md DEMO_SCRIPT.md DESIGN.md PLAN.md PRD.md README.md TECH_STACK.md docs eslint.config.mjs knowledge.md next.config.ts package-lock.json package.json postcss.config.mjs scripts src supabase tests tsconfig.json`
   - `git diff --cached --name-only` (must NOT include `.env`, `.playwright-mcp/`, `.vscode/`, `.freebuff/`)
2. Commit:
   - `git commit -m "feat: build Pani Aya Paani Alert app"`

### 2) Deploy (optional, needs auth)
- Vercel CLI was not authenticated in this environment and no `VERCEL_TOKEN` was available.
- If deploying:
  1. `vercel login` (or provide `VERCEL_TOKEN`)
  2. Set env vars in Vercel (names only): `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (optional), `SUPABASE_SECRET_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (optional fallback), `SUPABASE_STORAGE_BUCKET=reports`, `GEMINI_API_KEY`, `GEMINI_API_KEY_BACKUP` (optional), `GEMINI_MODEL`, `ADMIN_PASSWORD`, `ADMIN_SESSION_SECRET`.
  3. `vercel --prod` (or connect repo). Ensure Supabase migrations 0001+0002 are applied and `reports` bucket exists/public.
  4. Run `npm run db:reset` only for demo environments (it clears demo/rows per script behavior).

### 3) Nice-to-have polish (only if time)
- Retake `docs/screenshots/report-desktop.png` showing the success state (currently may show submitting state).
- Consider adding a small visual badge/text in map popup for urgency when present (urgency is already in data/UI elsewhere).
- Add a quick smoke script or Playwright e2e for required-photo validation + tanker queue flow.
- If Gemini triage quality matters for demo, test with a real leak/flood photo (screenshots of UI often return unknown).
- Review `knowledge.md`/docs for any remaining copy drift after demo feedback.

## Quick commands
```bash
npm run dev
npm run lint
npm run typecheck
npm test
npm run build
npm run db:reset   # deterministic demo seed (Karachi-relative dates)
npm run db:seed
```

## Demo starting point
After `npm run db:reset`, open `/` then `/map` → `/report` (leak photo+location) → `/tanker` (request/position) → `/admin` (status + tanker dispatch) → `/areas/lyari` (streak/complaint). Admin password is in local `.env` (`ADMIN_PASSWORD`) — never print or commit it.
