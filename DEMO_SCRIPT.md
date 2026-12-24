# 3-Minute Demo Script — Pani Aya?

**Before you start (do this 5 minutes before):**
1. `npm run db:reset` — fresh demo data with relative Karachi dates (12 areas, 22 reports, 66 confirmations, 4 demo tanker requests; today has reports; Lyari has a 5-day streak, Baldia Town and Hijrat Colony 2-day streaks).
2. `npm run dev` (or use the deployed URL) and open `http://localhost:3000` in a desktop browser at ~1280px. Keep a second tab for `/admin/login` and a phone-sized window (or DevTools 390×844) ready.
3. Confirm admin password from your local `.env` (never show it on screen while typing). If Gemini is unavailable, the fallback template still works — know which state you'll show.
4. Keep this script and a backup screenshot of `/map`, `/areas/lyari` and `/admin` in case Wi-Fi drops.

**Total: ~3:00.** Bracket timings are cumulative.

---

### 0:00–0:20 — Hook (no clicks)
**On screen:** Home page, top.

> "Karachi doesn't just have a water shortage. It has a visibility shortage. When the tap is dry for the fourth day, you don't know whether it's just your street or half the neighbourhood. KWSC now has an app, OTS, helpline 1334 and one-window centres — but none of them gives residents a shared, visible answer to one simple question: *Pani aya?*"

### 0:20–0:40 — Home: live stats + rain banner
**Click:** none; point at rain banner and stats strip.

Say: "This is Pani Aya — did water arrive? It's an independent, bilingual civic map. Right now it's a dry December day, so the rain banner honestly says no rain expected. If rain is forecast in the next six hours it changes to travel advice. These are live counters from community reports — seeded demo entries are clearly labelled demo."

Point at the footer/pill: "Community and demo data, not official KWSC data."

### 0:40–1:15 — Map: every report by status, filters, labelled seasonal demo layer
**Click:** **Map** in header → `/map`.

- Point at the map and report list: "Every report is a pin coloured by its public state — teal New, amber In progress, green Fixed. The list on the side shows every filtered report with photo, type and status."
- **Click status filter "In progress"** → only seen/dispatched reports remain (Lyari's ETA report, the Clifton leak, the Lines Area flood). **Back to "All"**, then pick type **Leak** → Kharadar and Clifton leak pins only. **Back to "All types"**.
- Toggle **Seasonal demo hotspots** off and on: "It's December, so there's no live flood forecast. These blue dashed rings are labelled seasonal demo hotspots from known waterlogging locations — clearly separate from reports."
- **Click a pin or a list card's Map button** → popup shows type, public status, urgency, confirmations and an area link. **Click Lyari's area link** to go to `/areas/lyari`.

### 1:15–1:45 — Area page + community confirmation
**On screen:** `/areas/lyari`.

- Point at streak hero: "5 days missed. Recent reports show statuses — some seen, the latest dispatched with an ETA note."
- **Click Confirm on the active missed-water report.** Count increments and button becomes "Confirmed" / disabled. Click again / reload — "One confirmation per device per report; duplicate taps don't inflate it."

### 1:45–2:10 — Report a leak with a photo + location
**Click:** **Report** in header → `/report`.

- Choose type **Leak / رساؤ** (teal tile). Try submitting without a photo first → validation says a photo is required.
- If geolocation is available, click **Use my location**; otherwise pick an area from the dropdown, e.g. **Clifton**, and optionally place a pin. Add a short note: "Leaking main near the corner, water running for hours." (Do not include personal details.)
- Attach a photo of a leaking pipe or wet street (a sample image on the demo device works). Say: "Gemini reads the photo and suggests the type and urgency — but it's only a suggestion. The resident confirms the type; AI never publishes on its own." Wait for the suggestion card to show type + urgency, keep or change the type, then **Click Submit**.
- Point at success panel: "Photo, area, type and the AI urgency suggestion saved; duplicate submissions for the same area, type and day return the existing report instead of spamming."

### 2:10–2:35 — Request a tanker + queue position
**Click:** **Tanker** in header → `/tanker`.

- Show the demo queue: Lyari is #1, Baldia Town #2, Hijrat Colony is on the way, Clifton delivered earlier. Say: "This is a community demo request queue, not an official KWSC booking."
- Pick an area (e.g. DHA), add a note, click **Request a tanker** → your request appears in the list with **your position in the queue**; refresh to prove it persists. Point out **Cancel request** for a queued request.

### 2:35–2:55 — Admin: status loop + tanker dispatch + complaint
**Click:** open `/admin/login` in second tab → type password from `.env` (not shown on screen) → **Login**.

- Point at KPIs and the 7-day heat list ("based on community reports").
- In **Tanker requests**, click **Dispatch** on your new request (or a demo queued one), then **Complete**; point out the public `/tanker` tab updates after refresh/poll: "Admins can move a request from queued → dispatched → completed or cancel it."
- Find the report you just submitted in the queue → set **Seen** then **Dispatched** and type ETA **"Repair crew expected this evening"** → **Save**. Point out the **AI urgency badge** on the report card and that **any report type can be dispatched** (unlike the old missed-water-only rule).
- Back on `/areas/lyari`: **Click Confirm** on the active missed-water report → count increments once. Then **Draft complaint to KWSC** → editable Gemini letter (EN or Urdu), **Copy**, **Share on WhatsApp**. Mention the deterministic template fallback if Gemini fails.

### 2:55–3:00 — Close
- Select **اردو / Urdu** in the language toggle briefly — show RTL layout, labels, area names. Switch back to English if time is tight.
> "Pani Aya is a community water map with photos, a new / in progress / fixed status map, a tanker queue and AI-assisted urgency — bilingual, independent, and built for accountability. Thank you."

---

## Backup / failure fallbacks during demo

- **No internet / tile issues:** area list and area pages still work; use the list instead of the map.
- **Geolocation denied:** pick area manually from the dropdown.
- **Weather unavailable:** banner shows "Weather unavailable — water reports still work."
- **Gemini error/quota:** complaint still returns template draft labelled "Template draft — AI unavailable"; mention the fallback explicitly as a reliability feature.
- **Photo upload fails:** report still submits without a photo (state this as designed behaviour). A photo is required in the form; keep a sample image ready on the demo device.
- **Gemini triage fails/slow:** suggestion card hides or shows no urgency; the resident picks the type and submits as normal.
- **Unexpected broken state:** `npm run db:reset`, refresh, resume from the Map step. Keep `/admin` second tab logged in before starting.
- **Deployed URL issue:** run locally with `npm run dev`.
