# Tech Stack — Pani Aya?

## Summary

| Layer | Choice | Why |
|---|---|---|
| Framework | **Next.js (App Router) + React + TypeScript (strict)** | Server components for live data, route handlers for APIs, one deploy on Vercel |
| Styling | **Tailwind CSS v4 + shadcn/ui primitives** | Fast consistent UI; tokens in CSS; accessible controls |
| Map | **Leaflet** + OpenStreetMap tiles, client-only | No API key, reliable in hackathon, full control of markers/filters |
| Database | **Supabase Postgres** (server-side service access, RLS on with no public policies) | Managed Postgres + Storage; server-only secret stays off the client |
| Storage | **Supabase Storage** public bucket `reports` | Simple public image URLs for report photos |
| Admin auth | Custom password + **jose** signed HttpOnly JWT cookie | No Supabase Auth/NextAuth needed for one admin role |
| AI | **@google/genai** with primary/backup key and model from env; template fallback | Complaint drafting + optional vision triage, never a dead end |
| Weather | **Open-Meteo** forecast API (no key) | Current conditions + next-6-hours probability/precipitation |
| Geocoding | **Nominatim** reverse geocoding server-side with timeout + Haversine fallback | No key; graceful fallback to seeded areas |
| Validation | **zod** | Request body/query validation in route handlers |
| Dates | **date-fns** + **date-fns-tz** | Asia/Karachi day boundaries and relative labels |
| Icons / toasts | **lucide-react**, **sonner** | Consistent iconography and feedback |
| Tests | **vitest** (+ **tsx** for seed scripts) | Pure streak/heatmap/weather logic |
| Hosting | **Vercel** | Next.js native; requires Vercel auth or token |

## Packages

**Runtime:** `next`, `react`, `react-dom`, `tailwindcss` (+ `@tailwindcss/postcss`), `leaflet`, `@supabase/supabase-js`, `server-only`, `jose`, `zod`, `@google/genai`, `date-fns`, `date-fns-tz`, `lucide-react`, `sonner`, `clsx`, `tailwind-merge`, `class-variance-authority`, `radix-ui`/shadcn primitives as needed, `tw-animate-css`.

**Dev:** `typescript`, `@types/node`, `@types/react`, `@types/react-dom`, `@types/leaflet`, `eslint`, `eslint-config-next`, `vitest`, `tsx`.

`react-leaflet` is used only if compatible with the installed React version; otherwise a small client wrapper around plain Leaflet is used.

## Environment variables

Names only — see `.env.example`. Never commit real values.

| Name | Required | Notes |
|---|---|---|
| `NEXT_PUBLIC_APP_URL` | local | e.g. `http://localhost:3000`; client share uses `window.location.origin` |
| `NEXT_PUBLIC_SUPABASE_URL` | yes | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | optional | Kept for project completeness; server code does not need it |
| `SUPABASE_JWKS_URL` | optional | Not used by current architecture |
| `SUPABASE_SECRET_KEY` | yes | Server-only Supabase secret key (`sb_secret_…`) |
| `SUPABASE_SERVICE_ROLE_KEY` | fallback | Used only if `SUPABASE_SECRET_KEY` empty |
| `SUPABASE_STORAGE_BUCKET` | yes | Public bucket name, expected `reports` |
| `SUPABASE_DB_URL` | optional | Only for `npm run db:migrate` via `psql` |
| `GEMINI_API_KEY` | yes | Server-only |
| `GEMINI_API_KEY_BACKUP` | optional | Retried on failure/quota |
| `GEMINI_MODEL` | yes | Model ID configured for the project |
| `ADMIN_PASSWORD` | yes | Timing-safe compared |
| `ADMIN_SESSION_SECRET` | yes | Long random secret for admin JWT |
| `VERCEL_TOKEN` | optional | Only for CLI deploy if not logged in |

## Supabase setup

1. Project already exists; bucket `reports` is public.
2. Apply migration via logged-in CLI:
   ```bash
   supabase db push --remote=<project-ref> --yes
   ```
   or set `SUPABASE_DB_URL` and run `npm run db:migrate`, or paste both `supabase/migrations/0001_init.sql` and `supabase/migrations/0002_paani_alert.sql` into the SQL editor.
3. Run `npm run db:seed` / `npm run db:reset`.
4. Tables have RLS enabled and no anon/authenticated policies. Server route handlers use the secret key; the browser never sees it.

## Vercel setup

1. Import the repo (or `npx vercel link && npx vercel --prod` if authenticated).
2. Add all required env vars in Project Settings (production + preview). `NEXT_PUBLIC_APP_URL` should be the production URL; server code derives origin from request headers when needed.
3. Build command `npm run build`; Node 20+.
4. `vercel.json` is not required.

## Commands

```bash
npm install
npm run dev
npm run lint
npm run typecheck
npm test
npm run build
npm run db:migrate   # psql with SUPABASE_DB_URL, optional
npm run db:seed
npm run db:reset
```
