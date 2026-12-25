![Pani Aya demo](docs/screenshots/demo-real.gif)

# Pani Aya? (Paani Alert) 💧

**Karachi’s community water & rain reporting map** — report leaks/flooding with photo + location, track fixes on a live map, and request a water tanker with queue visibility.

🌐 **Live app:** https://pani-aya.vercel.app  
📦 **Repo:** https://github.com/Abdulhadi446/pani-aya  
🎥 **Demo video (YouTube):** https://www.youtube.com/watch?v=NstOeH1NxSc  
🏁 Built for **CodeStorm Hack Day Karachi 2026** (Water and rain)

> Independent civic tool. Not affiliated with or endorsed by KWSC/Government.

---

## What it does

- 📸 **Report an issue** with a photo + GPS location (leak, flooding, missed water, got water, pothole)
- 🤖 **Gemini photo triage** suggests issue type + urgency (suggestion only, with fallbacks)
- 🗺️ **Live map** shows reports as **New / In Progress / Fixed**
- 🚚 **Community tanker queue**: request a tanker and see your place in line
- 🛠️ **Admin dashboard** to update report/tanker status in real time
- 🌧️ **Live weather + rain radar overlay** (labeled provenance)
- 🌐 **Bilingual UI** (English / Urdu, RTL)

## Screenshots

| Home | Report |
|---|---|
| ![Home desktop](docs/screenshots/home-desktop.png) | ![Report mobile](docs/screenshots/report-mobile.png) |

| Map | Area view |
|---|---|
| ![Map desktop](docs/screenshots/map-desktop.png) | ![Area desktop](docs/screenshots/area-desktop.png) |

| Tanker queue | Admin |
|---|---|
| ![Tanker desktop](docs/screenshots/tanker-desktop.png) | ![Admin dashboard](docs/screenshots/admin-login-desktop.png) |

| Mobile home |
|---|
| ![Home mobile](docs/screenshots/home-mobile.png) |

## Demo video

- YouTube: https://www.youtube.com/watch?v=NstOeH1NxSc
- Real mouse-movement demo (local): `brag-output/brag-real.mp4`
- Generated demo (local): `brag-output/brag.mp4`
- Voiceover: `edge-tts` (`en-US-AvaMultilingualNeural`)

## Problem & Solution

### Problem
Karachi residents can’t easily report or track water leaks, flooding, or tanker needs in one place, so issues get duplicated and response is unclear.

### Solution
Pani Aya provides one bilingual map-based flow to report issues (photo + location), track status updates, and manage a transparent community tanker queue.

## How it works (user flow)

```mermaid
flowchart TD
    A[Resident opens Pani Aya] --> B{What do they need?}
    B -->|Report issue| C[Pick issue type]
    C --> D[Use my location / pin]
    D --> E[Upload photo]
    E --> F[Gemini triage: type + urgency suggestion]
    F --> G[Submit report]
    G --> H[Saved in Supabase]
    H --> I[Appears on live map]
    I --> J[Admin updates status]
    J --> K[New / In Progress / Fixed]

    B -->|Need water| L[Use my location]
    L --> M[Request tanker]
    M --> N[Queued with position]
    N --> O[Admin: dispatched/completed/cancelled]
```

## Report status lifecycle

```mermaid
stateDiagram-v2
    [*] --> new
    new --> in_progress: Admin updates
    in_progress --> fixed: Resolved
    new --> fixed: Resolved directly
    fixed --> [*]
```

## Tanker queue flow

```mermaid
flowchart LR
    R[Resident request] --> Q[Queued]
    Q --> D[Dispatched]
    D --> C[Completed]
    Q --> X[Cancelled]
    D --> X
```

## Architecture

```mermaid
flowchart TB
    U[User Browser\nMobile/Desktop] --> N[Next.js App Router\nUI + API Routes]
    A[Admin Browser] --> N

    N --> S[(Supabase Postgres)]
    N --> ST[(Supabase Storage\nreport photos)]
    N --> G[Gemini API\nphoto triage + complaint draft]
    N --> OM[Open-Meteo\nweather/rain context]
    N --> RV[RainViewer\npublic rain radar tiles]
    N --> OSM[OpenStreetMap / Nominatim\nmap + reverse geocode]

    S --> T1[areas]
    S --> T2[reports]
    S --> T3[confirmations]
    S --> T4[tanker_requests]
```

## Data model (core)

```mermaid
erDiagram
    AREAS ||--o{ REPORTS : has
    AREAS ||--o{ TANKER_REQUESTS : has
    REPORTS ||--o{ CONFIRMATIONS : receives

    AREAS {
      uuid id PK
      text slug UK
      text name_en
      text name_ur
      float lat
      float lng
    }
    REPORTS {
      uuid id PK
      uuid area_id FK
      text type
      text status
      text photo_path
      text note
      float lat
      float lng
      text ai_urgency
      bool is_demo
      date report_date
      text device_id
    }
    CONFIRMATIONS {
      uuid id PK
      uuid report_id FK
      text device_id
      timestamptz created_at
    }
    TANKER_REQUESTS {
      uuid id PK
      uuid area_id FK
      text status
      text note
      text device_id
      bool is_demo
      timestamptz created_at
    }
```

## Tech stack

- **Frontend:** Next.js 16 (App Router), React 19, TypeScript (strict), Tailwind CSS v4
- **Map:** Leaflet + OpenStreetMap tiles
- **Backend:** Next.js route handlers (`/api/*`), `zod` validation
- **DB/Storage:** Supabase Postgres + Supabase Storage (server-only secret key)
- **AI:** Gemini (`@google/genai`) for photo triage + complaint drafting (with fallbacks)
- **Weather/Radar:** Open-Meteo + RainViewer public radar overlay (provenance labeled)
- **Auth (admin):** custom signed cookie (`jose`)

## Local setup

### 1) Install

```bash
npm install
```

### 2) Configure environment

Create `.env` (do **not** commit it). Use `.env.example` as reference:

```bash
cp .env.example .env
```

Required/used variables (names only):

```env
SUPABASE_URL=
SUPABASE_SECRET_KEY=
SUPABASE_DB_URL=              # optional (for psql migration helper)
ADMIN_PASSWORD=
ADMIN_SESSION_SECRET=
GEMINI_API_KEY=
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

### 3) Apply migrations

Option A (Supabase CLI):

```bash
supabase db push --linked
```

Option B (psql helper, if `SUPABASE_DB_URL` is set):

```bash
npm run db:migrate
```

### 4) Seed real reference areas (no demo reports)

```bash
npm run db:seed
```

Reset + reseed:

```bash
npm run db:reset
```

### 5) Run

```bash
npm run dev
```

Open http://localhost:3000

## Use the deployed app

1. Open https://pani-aya.vercel.app
2. Click **Report** and allow location access
3. Pick issue type, upload a photo, submit
4. Open **Map** to see status pins and rain radar overlay
5. Open **Tanker** to request and track queue position
6. Admins can sign in at `/admin` to update statuses

## Scripts

```bash
npm run dev        # start dev server
npm run lint       # eslint
npm run typecheck  # tsc --noEmit
npm test           # vitest
npm run build      # production build
npm run db:seed    # seed real Karachi reference areas
npm run db:reset   # clear + reseed
npm run db:migrate # apply SQL migrations via psql (optional)
```

## API (high level)

- `GET /api/areas` — list areas
- `GET /api/areas/resolve?lat=&lng=` — resolve coordinates to nearest area
- `GET /api/reports` / `POST /api/reports` — list/create reports
- `POST /api/reports/:id/confirm` — confirm a report (one per device)
- `POST /api/reports/:id/status` — admin status update
- `POST /api/complaint` — Gemini complaint draft (fallback supported)
- `GET/POST /api/tankers` — tanker queue / request
- `POST /api/tankers/:id/cancel` — cancel own request
- `POST /api/tankers/:id/status` — admin tanker status update
- `GET /api/weather` — weather context

## Project structure

```text
src/
  app/                 # Next.js App Router pages + API routes
  components/          # UI (report form, map, tanker, admin, etc.)
  lib/                 # shared logic (areas, dictionary, dates, server helpers)
scripts/               # seed/reset/migrate scripts
supabase/migrations/   # SQL migrations
docs/screenshots/      # README/demo screenshots
tests/                 # vitest tests
```

## Safety & guardrails

- No KWSC/Government affiliation or endorsement claims
- No fabricated reference numbers/official stats
- AI output is suggestion/draft only (never auto-submitted to authorities)
- Photo upload failure does not block report submission (report still saved)
- No secrets/PII committed; `.env` stays local

## Docs

- [PRD.md](PRD.md)
- [PLAN.md](PLAN.md)
- [ARCHITECTURE.md](ARCHITECTURE.md)
- [DATA_MODEL.md](DATA_MODEL.md)
- [TECH_STACK.md](TECH_STACK.md)
- [DESIGN.md](DESIGN.md)
- [DEMO_SCRIPT.md](DEMO_SCRIPT.md)

---

Made with ❤️ for Karachi.
