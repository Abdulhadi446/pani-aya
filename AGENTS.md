# AGENTS.md — Pani Aya?

Conventions and guardrails for anyone (human or agent) editing this repo.

## Project

Next.js App Router + TypeScript strict + Tailwind CSS v4 + shadcn-style UI, Supabase Postgres/Storage, Leaflet, Open-Meteo, Gemini (`@google/genai`), custom admin cookie with `jose`. See `TECH_STACK.md`, `ARCHITECTURE.md`, `DATA_MODEL.md`.

## Commands

```bash
npm run dev          # local dev server
npm run build        # production build — must pass before any deploy
npm run lint
npm run typecheck
npm test             # vitest pure logic tests
npm run db:seed      # upsert deterministic demo data (relative Karachi dates)
npm run db:reset     # clear + reseed demo data
npm run db:migrate   # optional: applies supabase/migrations/*.sql via psql "$SUPABASE_DB_URL"
```

Supabase CLI (logged in): `supabase db push --remote=<ref> --yes`. Long-running commands may be backgrounded.

## Conventions

- TypeScript strict; no `any` unless unavoidable. Prefer pure helpers in `src/lib` with unit tests.
- **Server-only boundary:** `src/lib/supabase/server.ts` has `import 'server-only'`. Never import it from client components or tsx scripts. Scripts use `SUPABASE_SECRET_KEY` directly via REST/Storage fetch.
- Validate every API body/query with `zod`; return consistent JSON errors `{ error, message }` with appropriate status.
- All UI strings live in the bilingual dictionary (`en`, `ur`); no hard-coded English in components. Use logical Tailwind spacing (`ps-`, `pe-`, `ms-`, `me-`, `start-`, `end-`) for RTL. Area names always available in both languages.
- Server Components fetch data through server helpers; client components use API routes and `fetch`.
- Times/dates: compute Karachi dates with `date-fns-tz` (`Asia/Karachi`), never rely on server local timezone (Vercel is UTC).
- Use `report_date` from Karachi today; dedupe key `(device_id, area_id, type, report_date)`.
- Never log secrets, notes, device IDs or full complaint bodies. Do not print `.env` values in terminals, docs, screenshots or commits.
- Keep admin checks in the `/admin` server page AND inside every admin API handler (defence in depth). There is no `middleware.ts` in Next 16.
- Mobile-first; touch targets ≥ 44px; labels/aria for icon-only buttons; `aria-live` for async status.
- Keep demo and live labels distinct: seeded records `is_demo = true`; UI shows "Demo"; seasonal flood layer labelled clearly as off-season illustration.

## Guardrails (product)

- Independent civic tool; never imply KWSC/Government partnership, endorsement, or use official logos.
- Do not fabricate reference numbers, complaint IDs, response times, future predictions or official statistics in app copy or AI output.
- Gemini output is always a suggestion/draft; resident confirms report type before publishing. Gemini photo triage also rates urgency as a suggestion only. Residents can edit complaint text before copying/sharing.
- The app never submits complaints to any authority. The `/tanker` page is a community demo request queue (queued → dispatched → completed/cancelled by an admin in this app); label it clearly as a community demo, not official KWSC booking, approval or dispatch.
- A report requires a photo and location (type can be leak, flood, missed water, got water or pothole). Photo upload failure still saves the report without a photo.
- Always keep non-AI fallbacks working (template complaint, weather-unavailable message, Nominatim → nearest area, upload failure → still submit).
- Preserve `.env` and existing docs; never overwrite `.env`. `.env.example` only names/empty placeholders.

## Do not

- Commit `.env*` (except `.env.example`), secrets, or PATs.
- Add anon/authenticated Supabase policies or a browser Supabase secret client.
- Store PII (names, phone, CNIC, addresses) or request them.
- Add heavy heatmap/map frameworks without need; no `vercel.json` unless required.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
