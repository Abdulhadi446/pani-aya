# PRD — Pani Aya? (پانی آیا؟)

**Event:** CodeStorm Hack Day Karachi 2026 · 24 Dec 2026, 8 PM–8 AM · Naya Nazimabad IT Park, Karachi
**Organisers/partners:** Saylani IT, MLH, Google Cloud, Gemini, Antigravity, Devpost. Top 3 teams each win a laptop; a $400 cash prize is mentioned (not stated as per team).
**Problem #1:** Water and rain
**One line (Paani Alert):** Report a leak, flooding or water problem with a photo and location, see every report on a map as new, in progress or fixed, request a water tanker and see your place in the queue — with streaks, heatmap, admin status loop, weather advice and Gemini-drafted complaint letters. Gemini also reads the photo and suggests urgency (bonus).

> Demo/community data — not official KWSC data. Not affiliated with KWSC or the Government of Sindh.

## 1. Problem

Karachi's water failure is not only a supply problem; it is an **accountability and visibility** problem.

- Residents often do not know whether their neighbourhood is the only one missing water, or whether thousands of others are in the same boat.
- Official channels now exist — KWSC Unified App, OTS, helpline 1334 and one-window complaint centres — but a complaint ticket does not show a neighbourhood-level pattern, and residents still report tankers that never arrive or being pushed to mark undelivered orders as received (recurring themes in user reviews of existing apps; we treat these as qualitative signals, not measured statistics).
- Without a shared record of "how many days has this area been missed?", residents cannot escalate with evidence, and responders cannot prioritise by visible need.

## 2. Evidence

| Source | What it tells us |
|---|---|
| [Energy Update — Karachi Receives Just 10 MGD Against 25 MGD Water Demand in Several Localities](https://www.energyupdate.com.pk/karachi-receives-just-10-mgd-against-25-mgd-water-demand-in-several-localities/) (22 Dec 2026) | Sindh Assembly was told several central localities receive only 10 MGD against 25 MGD demand; residents in Hijrat Colony, Saddar and Kharadar spend Rs15,000–20,000 on private tankers. |
| [Dawn — Opposition in Sindh Assembly flags water theft, supply failures across Karachi](https://www.dawn.com/news/2052900/opposition-in-sindh-assembly-flags-water-theft-supply-failures-across-karachi) (22 Dec 2026) | MPs named Kharadar, Pakistan Chowk, City Railway Colony, Gizri and Lines Area among localities facing severe water shortage, low pressure, broken valves and illegal connections. |
| [Dawn — K.W.S.C.: Karachi's Water, Somebody's Cash](https://www.dawn.com/news/2048149) (1 Dec 2026) | Around half a million households depend on tankers as a primary water source; KWSC reported ~650 MGD bulk supply against ~1,200 MGD estimated demand; non-revenue water estimates range from 55% to 75%. |
| [Dawn — One-window facility for Karachi's water-related complaints opens](https://www.dawn.com/news/2048659) (3 Dec 2026) | KWSC opened a one-window complaint centre and cited 24-hour helpline 1334, Unified App and website; complaints are registered and tracked until resolution. |
| [Dawn — KWSC launches app to book water tankers, lodge complaints](https://www.dawn.com/news/1971070) (5 Feb 2026) | The KWSC Unified App consolidates complaints, bill payment, tanker booking and request tracking in Urdu, English and Sindhi. |
| [Dawn — Karachiites in for price shock as KWSC set to hike bowser charges](https://www.dawn.com/news/2012051) (1 Jul 2026) | Official tanker rates exist, but residents reportedly pay several times the notified rates; KWSC formed a committee to review bowser charges. |
| [Express Tribune — Monsoon flood risk looms over Karachi](https://tribune.com.pk/story/2619715/monsoon-flood-risk-looms-over-karachi) (23 Jul 2026) | KMC lists 19 locations that regularly face severe waterlogging, including Nursery, NIPA Chowrangi, Karsaz, Saddar, Kharadar and Lyari's Cheel Chowk. |
| [Google Play — KWSC Unified App](https://play.google.com/store/apps/details?id=pk.gov.kwsc.kwsc_digital&hl=en) · [KWSC OTS](https://play.google.com/store/apps/details?id=com.hta.kwsb.ots&hl=en) | Existing official channels to book tankers and lodge/track complaints. Our product complements them rather than replacing them. |

**Insight:** Don't clone official complaint/tanker systems; build the independent layer that makes water problems visible, confirmable and escalatable. For the CodeStorm task card we add a clearly-labelled community demo tanker request queue (not official KWSC booking or dispatch) alongside the accountability layer.

## 3. Users

| User | Needs | What they get |
|---|---|---|
| **Resident** | Report missed water in seconds, know if neighbours are affected, confirm reports, share a complaint draft. | One-tap report, map, area page, streak, WhatsApp share, complaint letter in EN/UR. |
| **Community verifier** | Add weight to an existing report without creating an account or spam. | Anonymous "Confirm karo" button; one confirmation per device per report. |
| **Responder / admin** | See where water is missed, how long, how many confirmations, update status and ETA. | Password-gated dashboard, KPIs, heat list, status loop New → Seen → Dispatched → Resolved, ETA/admin note. |

## 4. User stories

**Resident**
- As a resident, I can switch between English and Urdu so I can use the app in my language.
- As a resident, I can report a leak or flooded street with a photo and location — or *Pani nahi aya*, *Pani aa gaya* or a pothole.
- As a resident whose location is unavailable, I can choose my area and optionally drop a pin.
- As a resident, I can see every report on a map coloured new, in progress or fixed and filter by status/type.
- As a resident, I can request a water tanker and see my place in the queue, cancel my queued request, and see when it is dispatched/completed.
- As a resident, Gemini reads my photo and suggests the report type and urgency; I confirm the type before submitting (suggestion only).
- As a resident, I see the area name and current streak after submitting.
- As a resident, I can confirm a missed-water report from my area without creating an account.
- As a resident, I can see recent reports and any admin ETA note for my area.
- As a resident, I can draft a formal complaint to KWSC in English or Urdu and copy or share it on WhatsApp.
- As a resident, I can see whether rain is likely in the next 6 hours and what to do.

**Community verifier**
- As a verifier, I can confirm a report once; pressing again does not inflate the count.

**Admin**
- As an admin, I can log in with a password and see KPIs, a 7-day heat list and a prioritised report queue.
- As an admin, I can move any report type New → Seen → Dispatched (with ETA) → Resolved and see the AI urgency suggestion.
- As an admin, I can add an ETA note such as "Repair crew expected this evening" that residents see on the area page.
- As an admin, I can dispatch, complete or cancel community tanker requests

**Hackathon judge**
- As a judge, I can understand the problem, see a live map, submit and confirm a report, watch admin update it, and generate a complaint in under 3 minutes.

## 5. Scope

### P0 — must work end to end
1. Bilingual public app (English + Urdu, RTL, persisted toggle, dictionary strings, bilingual area names).
2. Report flow with one-tap types, geolocation → Nominatim → nearest-area fallback, manual area + optional pin, 280-char note, dedupe per `(device_id, area_id, type, report_date Asia/Karachi)`, bilingual success state with area, streak, area link and share.
3. Leaflet map with colour-coded markers, filters (All / Missed water / Got water / Flood & pothole), seasonal demo layer toggle, popups, area list with streak pills.
4. Seeded 12 Karachi areas and 20 demo reports across all 12 areas with relative dates, confirmations and `is_demo = true`.
5. Anonymous confirmation with one confirmation per device per report.
6. Area detail page with streak, missed days in last 7 days, reports, confirmation counts, admin ETA note, confirm buttons, complaint drafter and WhatsApp share.
7. Streak + 7-day heatmap as pure, unit-tested functions with Asia/Karachi dates.
8. Admin password login (timing-safe compare, signed HttpOnly cookie via `jose`), dashboard KPIs, heat list, status updates and ETA/admin notes.
9. Rain banner + 6-hour advice via server-side Open-Meteo with 10–15 min caching and graceful failure.
10. Gemini complaint letter in EN/UR from live data, editable/copyable panel, polished deterministic fallback.
11. WhatsApp share via `https://wa.me/?text=...` using `window.location.origin`.
12. Home + navigation + mobile-first layout + demo/community disclaimer.

### Paani Alert task-card features (implemented)
- **Leak + flood reports with photo and location:** `leak` type added; report photo required (JPEG/PNG/WebP, client-compressed ≤1 MB and ≤1280 px longest side) uploaded to public bucket `reports`; upload failure does not block saving the report; location via geolocation/manual area/optional pin.
- **Map of every report by public status:** pins coloured New / In progress (seen or dispatched) / Fixed (resolved), with type icon, status and type filters, popups and a report list; seasonal demo layer stays clearly labelled.
- **Tanker request + queue position:** `/tanker` community demo queue (`queued → dispatched → completed/cancelled`), one active request per device, position among queued requests, device-owned cancel, admin dispatch/complete/cancel. Explicitly not official KWSC booking or dispatch.
- **Bonus — Gemini photo urgency:** `POST /api/ai/triage` returns `{ suggested_type, confidence, reason, urgency: low|medium|high|critical }`; suggestion only, resident confirms type, stored as `ai_urgency`, shown on success/report/admin cards; hidden on failure.
- **Migration `0002_paani_alert.sql`:** adds leak type, `ai_urgency`, drops missed-water-only dispatch constraint, adds `tanker_requests` with RLS/revokes.

### P1 (after P1-top, only if time remains)
- PWA manifest, "mark area restored" shortcut, About/methodology page.

### P2 — stretch only
- Weekly trends from real report counts labelled "based on community reports"; rain-day route warning with OSRM only when rain is forecast.

### Explicit non-goals
- Official tanker booking, approvals, finding "approved" tankers, or replacing KWSC Unified/OTS. The `/tanker` queue is a clearly-labelled community demo request/position tracker; it is not an official KWSC booking or dispatch system.
- Neighbour cost pooling, payments or donations.
- "AI that learns your area's schedule and predicts delays" — no historical schedule data; no fake predictions.
- Push notifications, SMS/WhatsApp bots, automated complaint submission to officials, or government integration claims.
- Official logos or any wording implying KWSC/government partnership.

## 6. Demo success metrics

- A judge can submit a leak/flood report with a photo and location (Gemini suggests type + urgency) and see it on `/map` with its status pin and in `/areas/[slug]` within one refresh.
- A judge can request a tanker on `/tanker`, see their queue position, cancel it, and watch admin dispatch/complete it.
- Confirmation count increments once per device; duplicate confirm is handled gracefully.
- Admin can move a report New → Seen → Dispatched with ETA; the area page shows the ETA on refresh/poll.
- Complaint letter generates in English and Urdu; with Gemini keys invalid/missing the template fallback still produces a ready-to-edit letter.
- Urdu mode has `dir="rtl"`, right-aligned text, Urdu labels and no leftover English UI labels.
- With Open-Meteo blocked, the banner says weather is unavailable and the rest of the app still works.
- Seeded data always includes reports "today" and 2–5 day streaks regardless of run date.
- `npm run lint`, `npm run typecheck`, `npm test` and `npm run build` all pass.

## 7. Three-minute narrative

1. **Hook (20s):** "Karachi doesn't just have a water shortage. It has a visibility shortage. When the tap is dry for the fourth day, you don't know if it's just your street."
2. **Evidence (25s):** "This week the Sindh Assembly heard some areas get 10 MGD against 25 MGD demand. KWSC now has an app, OTS, 1334 and one-window centres — but none of them show you a neighbourhood's missed-water streak. So we didn't build another tanker booking app."
3. **Demo (95s):** Show the home stats and rain banner ("no rain expected — December"). Open the map: Lyari on a 5-day streak, filter missed water, show seasonal demo flood hotspots clearly labelled demo. Report *Pani nahi aya* in an area; see success state with streak. Open the area; confirm a report; count increments. Switch to Urdu for a moment — RTL layout and labels.
4. **Admin loop (30s):** Log in as admin, point out KPIs and heat list, mark the new report Seen → Dispatched with ETA "Tanker expected 6–8 PM". Refresh the public area page; the ETA is there.
5. **Escalate + close (30s):** Generate a "Draft complaint to KWSC" in Urdu/English from live data; show it's editable and copyable and shareable on WhatsApp. "It's a community memory of missed water — independent, bilingual, and built for accountability, not another booking queue."
