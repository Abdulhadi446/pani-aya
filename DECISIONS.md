# Decisions & Build Log — Pani Aya?

## Product decisions

| Question | Decision | Why |
|---|---|---|
| What are we building? | Independent community map of missed water + accountability loop | Evidence says KWSC already has Unified App/OTS/1334/one-window centres; gap is neighbourhood visibility and streaks, not another tanker booking clone |
| Scope for hackathon | P0 end-to-end first, then P1-top (photo + Gemini vision triage), then P1 polish only if time | Working demo-able P0 beats polish; never cut report → map → admin → complaint/fallback |
| Languages | English + Urdu (RTL), full dictionary | Local users; judges expect bilingual Karachi civic tool |
| Report types | missed_water, got_water, flood, pothole | Covers water + rain problem; seasonal flood/pothole markers |
| Dedupe | One report per `(device_id, area_id, type, report_date)` Karachi date | Stops spam; DB unique index is real guard, API returns existing report |
| Confirmations | Anonymous, one per device per active missed-water report | Low friction community verification without accounts |
| Streak | got_water today → 0; else count consecutive days with missed and no got_water starting today/yesterday | Simple, explainable, testable; status resolved is response indicator, not water arrival |
| Heatmap | Missed-water report count per area last 7 Karachi days, sorted list + marker scaling; no heatmap lib | Lightweight, honest "based on community reports" |
| Admin auth | Custom password + 12h signed HttpOnly JWT cookie via `jose` | One admin role; avoids Supabase Auth/NextAuth complexity |
| AI | Gemini for complaint draft + photo triage suggestion with urgency rating; deterministic bilingual template fallback | AI adds value but never blocks; no auto-publish |
| Paani Alert task card | Added `leak` report type, required photo + location, every report pinned on map by public state (New / In progress / Fixed), Gemini urgency (`low/medium/high/critical`) | Matches CodeStorm task card: report a leak or flooded street with photo and location; see every report on a map; bonus Gemini urgency |
| Tanker queue | `/tanker` community demo request queue with position, device-owned cancel, admin dispatch/complete/cancel; migration `0002_paani_alert.sql` adds `tanker_requests` | Task card asks for tanker request + queue position; explicitly labelled community demo, not official KWSC booking/dispatch |
| Geocoding | Nominatim server-side with timeout; nearest seeded area via Haversine fallback; manual area selector | No key, graceful when rate-limited/blocked |
| Weather | Open-Meteo server-side cached 10–15 min with 6-hour rule-based advice | No key; honest dry December; graceful failure |
| Hosting | Vercel; no `vercel.json` unless needed | Next.js native; build must pass locally before deploy |
| Seasonal demo layer | 3–4 known waterlogging hotspots shown as labelled off-season demo overlay, toggleable | Shows rain problem honestly in December without faking live floods |

## Implementation decisions

- **Scaffold:** Next.js App Router with `src/` directory, TypeScript strict, Tailwind CSS v4, ESLint flat config. shadcn/ui-style local primitives (Button, Card, Badge, Input, Select, Textarea, Label) with `class-variance-authority`, `clsx`, `tailwind-merge`, and carefully matched tokens rather than fighting generator prompts on a docs-populated directory.
- **Map:** plain Leaflet in a client component loaded via `next/dynamic(..., { ssr: false })`; avoids React 19/react-leaflet compatibility risks. Popups built with DOM nodes (no unsafe HTML). Leaflet CSS imported client-side.
- **i18n:** cookie `pani_aya_lang` read by root layout, `<html lang dir>` set server-side; `localStorage` mirrors; client toggle sets cookie + state + `router.refresh()`. Server pages pass `lang`/dict slices to client components. Urdu uses Noto Nastaliq Urdu with larger line-height; map wrapper forced `dir="ltr"`.
- **Admin cookie:** JWT HS256 with `jose`, payload `{ role: 'admin' }`, `exp` 12h, cookie `pani_aya_admin`, HttpOnly, SameSite=Lax, Secure in production, path `/`. Password compare uses `crypto.timingSafeEqual` on SHA-256 digests (handles length differences).
- **Supabase access:** secret key from `SUPABASE_SECRET_KEY` fallback `SUPABASE_SERVICE_ROLE_KEY`. Server helper uses `@supabase/supabase-js` `createClient(url, key, { auth: { persistSession: false } })`. Seed script uses raw REST + Storage fetch or a non-server-only factory (tsx cannot import `server-only`).
- **Storage:** bucket `reports` already created public. Upload via server supabase storage `from(bucket).upload(path, buffer, { contentType })`; getPublicUrl. Unique path `reports/<uuid>.<ext>`. Failure logs generic warning only and returns report without photo.
- **Photo compression:** browser canvas draw → JPEG quality loop (≤0.85 down to 0.4) and max side 1280 px until ≤1 MB; accepts image/jpeg/png/webp. Triage call happens after selection; suggestion only fills a recommendation banner and never overwrites the user's chosen type without an explicit click (if user clicks "Use suggestion", it changes the selected type, still requiring Submit).
- **Triage metadata:** optional `ai_label`, `ai_confidence`, `ai_reason` read from form fields if supplied (validated); stored for audit; human-chosen `type` is authoritative.
- **Rate limiting:** simple in-memory sliding/fixed-window Map per route+IP (best-effort on serverless; DB constraints real guard).
- **Origin:** `getAppOrigin(req)` checks `NEXT_PUBLIC_APP_URL` in development, else `x-forwarded-proto`/`host`; client share uses `window.location.origin`.
- **Seed script:** TypeScript run with `tsx` (`scripts/seed.ts`), uses `process.loadEnvFile('.env')` or reads via `dotenv`-free loader, REST calls. Deterministic UUIDs sha256. `db:reset` deletes confirmations → reports → areas then calls seed. `db:seed` upserts areas, deletes seeded reports? Simpler: seed clears all demo rows and reseeds; user-created rows preserved on `db:seed`? Decision: `db:seed` first deletes `is_demo = true` reports/confirmations/areas and re-seeds demo; `db:reset` clears all confirmations, reports, areas and reseeds fresh. Document clearly.
- **Schema apply:** `supabase db push --remote=<ref> --yes`; if CLI fails, user pastes SQL. Migrate script requires `SUPABASE_DB_URL` and fails with helpful message if missing.

## Build log

- [x] Verified environment: Node v26.13.1, npm 11.20.0, psql 18.7, Supabase CLI 3.8.0 logged in; no `vercel` CLI; `npx vercel whoami` not authenticated. Supabase project ref `xyavfdanladsgqlvavpu`, bucket `reports` public.
- [x] Wrote `.gitignore`, `.env.example`, `README.md`, `PRD.md`, `PLAN.md`, `TECH_STACK.md`, `ARCHITECTURE.md`, `DATA_MODEL.md`, `DESIGN.md`, `DEMO_SCRIPT.md`, `AGENTS.md`, `DECISIONS.md`.
- [ ] Scaffold, packages, migration applied, seed verified
- [ ] P0 implementation
- [ ] P1-top photo + triage
- [ ] Verification + screenshots + deploy if possible

## Open items / notes

- Vercel deployment: CLI missing/unauthenticated and no `VERCEL_TOKEN`; will attempt local verification and provide exact deploy steps/env list unless auth becomes available.
- Gemini backup key is empty; helper skips empty backup.
- Screenshots referenced in README to be added after UI exists.
