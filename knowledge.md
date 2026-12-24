# Pani Aya? — Project Knowledge

## What this is

A community-verified map of missed water in Karachi. Next.js App Router + TypeScript strict + Tailwind CSS v4 + shadcn-style UI, Supabase Postgres/Storage, Leaflet, Open-Meteo, Gemini (`@google/genai`), custom admin cookie with `jose`. Independent civic tool; not affiliated with KWSC/government.

## Key code locations

- `src/app/` — App Router pages and API route handlers (`src/app/api/**/route.ts`).
- `src/components/` — UI: `admin/`, `area/`, `map/`, `report/`, `tanker/`, plus top-level `badges`, `header`, `footer`, `day-strip`, `weather-banner`, `dictionary-provider`, `language-toggle`, `home-sticky-cta`.
- `src/lib/` — helpers: `supabase/server.ts` (server-only), `server/{ai,areas,lang,resolve,tankers,weather}.ts`, `dictionary.ts`, `dates.ts`, `auth.ts`, `api.ts`, `areas.ts`, `streak.ts`, `heatmap.ts`, `weather.ts`, `rate-limit.ts`, `share.ts`, `types.ts`, `client/{device,image}.ts`.
- Admin guard: `isAdminAuthenticated()` in `src/app/admin/page.tsx` and admin API route handlers (no middleware in Next 16).
- `scripts/seed.ts`, `scripts/migrate.mjs` — DB seed/migrate.
- `supabase/migrations/0001_init.sql`, `0002_paani_alert.sql` — DDL (leak type, ai_urgency, tanker_requests).
- `tests/` — vitest pure logic tests (streak, weather, heatmap, paani-alert).
- Docs: `README.md`, `TECH_STACK.md`, `ARCHITECTURE.md`, `DATA_MODEL.md`, `AGENTS.md`, `PRD.md`, `PLAN.md`, `DESIGN.md`, `DECISIONS.md`.

## Commands

```bash
npm install
npm run dev          # local dev server (127.0.0.1:3000)
npm run build        # production build — must pass before deploy
npm run lint         # eslint .
npm run typecheck    # tsc --noEmit
npm test             # vitest run
npm run db:seed      # upsert deterministic demo data (Karachi dates)
npm run db:reset     # clear + reseed demo data
npm run db:migrate   # psql with SUPABASE_DB_URL (optional)
```

## Conventions and gotchas

- TypeScript strict; no `any` unless unavoidable. Prefer pure helpers in `src/lib` with unit tests.
- Server-only boundary: `src/lib/supabase/server.ts` has `import 'server-only'`. Never import it from client components or tsx scripts. Scripts use `SUPABASE_SECRET_KEY` directly via REST/Storage fetch.
- Validate every API body/query with zod; return consistent JSON errors `{ error, message }`.
- All UI strings live in bilingual dictionary (`en`, `ur`); no hard-coded English in components. Use logical Tailwind spacing (`ps-`, `pe-`, `ms-`, `me-`, `start-`, `end-`) for RTL. Area names available in both languages.
- Server Components fetch data through server helpers; client components use API routes and fetch.
- Times/dates: compute Karachi dates with `date-fns-tz` (`Asia/Karachi`), never rely on server local timezone (Vercel is UTC).
- Use `report_date` from Karachi today; dedupe key `(device_id, area_id, type, report_date)`.
- Never log secrets, notes, device IDs or full complaint bodies. Do not print `.env` values.
- Keep admin checks in the `/admin` server page AND inside admin API handlers (defence in depth).
- Mobile-first; touch targets >= 44px; labels/aria for icon-only buttons; `aria-live` for async status.
- Keep demo and live labels distinct: seeded records `is_demo = true`; UI shows "Demo"; seasonal flood layer labelled clearly as off-season illustration.
- Guardrails: independent civic tool; never imply KWSC/Government partnership. Do not fabricate reference numbers, complaint IDs, response times, future predictions or official statistics. Gemini output is always a suggestion/draft (type + urgency); resident confirms report type before publishing and can edit complaint text. Reports require a photo and location; types are leak, flood, missed_water, got_water, pothole. The `/tanker` queue is a community demo request queue (not official KWSC booking/dispatch). App never submits complaints. Always keep non-AI fallbacks working. Preserve `.env` and existing docs; never overwrite `.env`. `.env.example` only names/empty placeholders.
- Do not commit `.env*` (except `.env.example`), secrets, or PATs. No anon/authenticated Supabase policies or browser secret client. No PII stored or requested.
- Supabase secret key only read by server code. RLS enabled, no anon/authenticated policies; only server secret accesses data.
- Admin auth: password gate with signed HttpOnly cookie (jose, 12h), `SameSite=Lax`, `Secure` in production.
- Leaflet map is client-only via `next/dynamic(..., { ssr: false })`.
- Gemini helper tries primary then backup key on failure, with timeout; complaint route falls back to template; triage returns `{ ok: false }` on failure.
- Weather helper uses Open-Meteo with revalidate 600s; failures return `{ available: false, advice: fallback }`.
- Rate limiting is in-memory per-IP/per-key bucket; DB unique constraints are real dedupe guard.
- Next.js 16 has breaking changes; read guides in `node_modules/next/dist/docs/` before writing code.
