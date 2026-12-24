# Build Plan — Pani Aya?

Target: a working, demo-able P0 in a 4–5 hour hackathon window, then P1-top (photo + Gemini vision triage), then polish and deploy if Vercel auth is available.

## Timeboxes

| Window | Work | Done when |
|---|---|---|
| 0:00–0:20 | Decisions, docs, scaffold, install packages, env names, scripts | `package.json`, docs, Next.js app boots |
| 0:20–0:50 | Migration DDL + indexes + RLS, seed/reset scripts, server Supabase client, pure streak/heatmap/weather functions, Vitest tests | `supabase db push` applied; `npm run db:reset` works; unit tests pass |
| 0:50–1:30 | Report API with dedupe + photo hook, confirm API, `/report` form with geolocation/manual fallback/area resolution/success | Report creates, appears in DB, duplicate returns existing, confirmation count increments once |
| 1:30–2:20 | Home, header/nav, bilingual dictionary + RTL, `/map` with Leaflet markers/filters/area list, `/areas/[slug]` | Home/map/area pages work in EN and UR on mobile + desktop |
| 2:20–3:00 | Admin login, signed cookie, server-page + API guards, dashboard KPIs/heat list/status/ETA updates | Admin can log in, update status + ETA; public area page reflects it |
| 3:00–3:35 | Rain banner + 6-hour advice with cache/fallback, Gemini complaint letter EN/UR + template fallback, WhatsApp share | Both letters generate; forced Gemini failure still produces fallback |
| 3:35–4:15 | P1-top: client photo compression, Storage upload, Gemini triage suggestion UX, photo display; QA states, language, RTL, lint/typecheck/tests/build, browser smoke | Full checklist passes at 390×844 and desktop |
| 4:15–4:30 | Reset seed, README/DEMO_SCRIPT screenshots + verification, git commits, Vercel deploy if auth available | Clean `db:reset` demo run works; docs match reality |

## Checklist

- [ ] Docs committed (`README`, `PRD`, `PLAN`, `TECH_STACK`, `ARCHITECTURE`, `DATA_MODEL`, `DESIGN`, `DEMO_SCRIPT`, `AGENTS`, `DECISIONS`)
- [ ] `.env.example` has names only; `.env` untouched and gitignored
- [ ] Next.js scaffold with TypeScript strict, Tailwind v4, shadcn/ui primitives
- [x] `supabase/migrations/0001_init.sql` + `0002_paani_alert.sql` applied remotely; RLS enabled, no public policies
- [x] Paani Alert features: leak reports, required photo + location, public status map (new / in progress / fixed), tanker request queue with position, Gemini urgency rating
- [ ] Public bucket `reports` exists
- [ ] Seed script (12 areas, 20 reports, confirmations, relative dates) + reset script
- [ ] Pure streak + heatmap functions and tests (Asia/Karachi)
- [ ] Weather helper + tests
- [ ] APIs: areas, area detail, resolve, reports, confirm, status (admin), stats, weather, complaint, triage, admin login/logout
- [ ] Admin cookie verified in `/admin` server page + admin route handlers
- [ ] Bilingual dictionary with no missing keys; RTL verified
- [ ] Map filters + seasonal demo layer + disclaimer
- [ ] Complaint letter editable/copyable, share on WhatsApp
- [ ] Photo compress ≤1 MB/≤1280 px, upload failure non-blocking, triage suggestion requires resident confirmation
- [ ] Production build passes before any deploy

## Demo flow (see `DEMO_SCRIPT.md` for click-by-click)

Reset seed → Home (stats + rain banner) → Map (filters + Lyari streak + labelled seasonal demo hotspots) → Report *Pani nahi aya* → Success/streak → Area page → Confirm → Admin login → status/ETA → refresh area page → Draft complaint EN/UR + fallback → WhatsApp share.

## Fallbacks

**Time running short — cut in this order:**
1. Photo + triage UX (keep Storage code only if tested)
2. Seasonal demo layer visuals (keep at least 3 labelled demo pins if possible)
3. PWA/About extras
4. Visual polish

**Never cut:** report → map → confirm → admin status/ETA → complaint/fallback → bilingual toggle.

**Service failures:**
- Gemini down/quota/invalid model → deterministic bilingual template complaint; triage hidden and report still submits with chosen type.
- Open-Meteo down → "Weather unavailable — water reports still work."
- Nominatim down/rate-limited → nearest seeded area by Haversine.
- Supabase Storage upload fails → report saved without `photo_url`.
- Vercel CLI/auth unavailable → local build + demo; give exact deploy commands with env var list.
- Supabase CLI db push fails → paste `0001_init.sql` then `0002_paani_alert.sql` in Supabase SQL Editor; no code changes needed.
