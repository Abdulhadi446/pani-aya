# Design — Pani Aya?

**Direction:** "Water-stained notebook meets live city map." A calm, trustworthy civic utility — not a generic SaaS landing page, not alarmist. The user is often on a phone, in a hurry, possibly in Urdu. Clarity and dignity come first; the city map and day-streak drops are the signature visuals.

## Tokens

Defined as CSS variables in `src/app/globals.css` and mapped into Tailwind v4 `@theme inline`.

| Token | Approx value | Use |
|---|---|---|
| `--background` | warm off-white sand `#f6f1e7` | page background |
| `--surface` | `#fffdf8` | cards, panels |
| `--foreground` | deep ink navy `#0f2a33` | body text |
| `--muted-foreground` | `#52636a` | secondary text (contrast checked) |
| `--primary` / `--primary-foreground` | deep teal `#0b5563` / `#f7fbfa` | CTAs, active nav, water identity |
| `--secondary` / `--accent-soft` | pale aqua `#e3f0ef` | chips, backgrounds |
| `--missed` | amber/ochre `#b45309` (bg `#fef3c7`) | missed water / streaks / warnings |
| `--arrived` | green `#15803d` (bg `#dcfce7`) | got water / resolved |
| `--flood` | blue `#1d4ed8` (bg `#dbeafe`) | flooding / rain |
| `--pothole` | burnt orange-brown `#9a4a16` (bg `#ffedd5`) | potholes |
| `--border` | `#ded5c3` | hairlines, card borders |
| `--ring` | teal | focus rings |
| `--destructive` | `#b91c1c` | errors |

Dark mode is not a priority; keep light, readable civic-paper aesthetic. Contrast: body text ≥ 7:1, muted ≥ 4.5:1, buttons ≥ 4.5:1. Colour is never the only signal — every status has text/icon.

## Typography

- English/Latin: `Geist` or `Inter` sans via `next/font`, tight display headings, comfortable body 15–17px.
- Urdu: `Noto Nastaliq Urdu` via `next/font/google` (or Noto Naskh Arabic fallback) with larger size (~1.15×), generous line-height (2.0+ for body), and `lang="ur"`.
- Root `<html lang="en" dir="ltr">` or `lang="ur" dir="rtl"` from the language cookie. In RTL, use logical properties (`ps-`, `pe-`, `ms-`, `me-`, `text-start`); Leaflet map container stays LTR internally for tiles/controls.
- Numerals: Western digits in both languages for consistency, or Urdu-friendly; ensure streak numbers/units are localized labels ("دن" for days).

## Layout & components

- **Header:** wordmark "پانی آیا؟ / Pani Aya?" (language-aware), nav: Home, Map, Report, Admin, Language toggle (EN | اردو). Sticky, blurred off-white, bottom hairline. Mobile: compact nav in header + bottom sticky CTA bar on Home/Map ("Report water status").
- **Language toggle:** segmented pill; sets `pani_aya_lang` cookie + localStorage; calls `router.refresh()` so Server Components re-render in the new direction/language. Do not mix hard-coded strings — all UI strings from `src/lib/dictionary.ts`.
- **Demo ribbon / badge:** small pill "Demo / community data — not official KWSC data" on seeded content and footer disclaimer on every page. Seeded report cards/markers get a "Demo" chip.
- **Rain banner:** horizontal card with temp, rain probability, and plain-language 6-hour advice; blue accent for rain, neutral for dry, muted for unavailable. Server-rendered with 10-min cache.
- **Home hero:** asymmetric two-column on desktop: left — eyebrow ("Karachi water, reported by residents"), big headline ("Did water arrive at your tap today?"), short paragraph, CTAs (Report water status primary, View map secondary); right — a "streak card" preview / live stats. Subtle ripple/drop SVG pattern, not generic gradient blobs.
- **Stats strip:** three live counters (reports today, areas with missed water today, longest active streak) using tabular numerals.
- **How it works:** three numbered steps: Report → Confirm → Escalate, with icons (droplet, users/check, file-text) and bilingual copy.
- **Map:** map takes most of viewport with a collapsible area list panel on desktop (left or right, RTL-aware) and bottom sheet/list on mobile. Marker styling:
  - missed water: amber/red drop, size grows with active missed count/streak; popup with area, streak pill, status, confirmations, time, link to area.
  - got water: green circle with check.
  - flood: blue/purple marker; pothole: brown/orange cone/circle.
  - seasonal demo flood hotspots: dashed blue ring + "Demo" tooltip; toggle default on but clearly labelled; separate from live reports.
  - Filters: All, Missed water, Got water, Flood & pothole; toggle seasonal demo layer. Accessible labelled buttons.
  - Legend always visible; attribution: Leaflet + © OpenStreetMap contributors.
- **Area list:** sorted by active missed reports then streak; each row has area name (current language + secondary in other language small), streak pill ("5 days missed" / "مسلسل 5 دن پانی نہیں"), 7-day missed count, and link.
- **Report form:** big one-tap type tiles with icon + label + colour; photo optional with preview, "AI suggestion" banner only after triage (e.g. "AI thinks: Flooding (82%) — suggestion only, you choose"), resident must keep/change type; "Use my location" with status states; fallback area `<select>`; optional "Drop a pin on map" small map; note textarea with 0/280 counter; submit button; success panel with area, streak drop visual, share buttons, area link.
- **Area detail:** header with area names, streak hero (large number + drops), 7-day missed days count, ETA callout if present (amber with megaphone/clock), reports list cards (type badge, status badge, time, note, photo thumbnail, confirmation count + confirm button only for active missed-water, demo chip), complaint drafter card, share card.
- **Complaint drafter:** "Draft complaint to KWSC" button, EN/UR segmented choice defaulting to UI language, optional resident note, editable subject input + body textarea in a bordered "letter" panel, source tag ("Drafted by Gemini — review before sending" or "Template draft — AI unavailable"), copy button, WhatsApp share button that includes the draft. Clearly states no complaint is submitted by the app.
- **Admin:** utilitarian but same tokens. Login card with password field; dashboard header with logout. KPI cards (4). Heat list section (7-day missed counts, bars). Report queue as responsive cards/table with status/type badges, area, confirmations, note, time, quick status buttons/select, ETA text input, admin note input, Save; disabled/invalid options (Dispatched only for missed_water). Polling every 15–20s optional; manual refresh button.
- **Toasts:** sonner for success/error feedback, bilingual strings.
- **Footer:** demo/community disclaimer, independence from KWSC/government, sources/methodology link point, helpline 1334 mention as "official channel" without implying partnership.

## States

Every interactive surface needs: default, hover, active, focus-visible, disabled, loading (spinner/skeleton, disabled buttons), empty ("No missed-water reports today — report if your tap is dry"), error (inline message + retry), success. Geocoding, weather, Gemini and upload failures are graceful and never block core actions. `aria-live="polite"` regions announce success/error/confirmation counts.

## Accessibility & motion

- Touch targets ≥ 44px; form controls labelled (visible labels, not placeholder-only); icon buttons have `aria-label`.
- Focus-visible ring 2px teal with offset; logical keyboard order; skip link to content.
- `prefers-reduced-motion` respected (CSS transitions minimized); subtle drop/ripple animation only decorative.
- Map content is redundant in area list and area pages (screen-reader/keyboard accessible alternatives).
- Contrast checked per tokens; status uses text + colour.

## Copy rules

- Short, direct, human; bilingual dictionary keys for every string (including aria-labels, errors, empty states, metadata).
- Never claim official partnership, never invent reference numbers or response times, never present demo pins as live floods.
- AI output always labelled as suggestion/draft and editable.
