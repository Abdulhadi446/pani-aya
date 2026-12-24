import "server-only";
import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { formatKarachiDate, formatKarachiDateTime } from "@/lib/dates";
import { URGENCY_LEVELS, type ComplaintResult, type Lang, type ReportType, type TriageSuggestion } from "@/lib/types";

const MODEL = () => process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash";

function geminiKeys(): string[] {
  return [process.env.GEMINI_API_KEY, process.env.GEMINI_API_KEY_BACKUP]
    .map((k) => k?.trim())
    .filter((k): k is string => Boolean(k));
}

type GeminiPart = { text: string } | { inlineData: { data: string; mimeType: string } };

/**
 * Try the primary Gemini key, then the backup key. Returns raw text or null.
 * Never logs keys, prompts, notes or photos.
 */
async function generateJson(parts: GeminiPart[], temperature: number, timeoutMs = 12_000): Promise<string | null> {
  const keys = geminiKeys();
  if (!keys.length) return null;
  for (let i = 0; i < keys.length; i++) {
    try {
      const ai = new GoogleGenAI({ apiKey: keys[i]!, httpOptions: { timeout: timeoutMs } });
      const res = await ai.models.generateContent({
        model: MODEL(),
        contents: [{ role: "user", parts }],
        config: {
          responseMimeType: "application/json",
          temperature,
        },
      });
      const text = res.text?.trim();
      if (text) return text;
    } catch {
      // Swallow provider details; caller falls back gracefully.
      console.warn(`[ai] gemini attempt ${i + 1} failed`);
    }
  }
  return null;
}

function parseJsonObject(text: string): unknown | null {
  try {
    return JSON.parse(text);
  } catch {
    const start = text.indexOf("{");
    const end = text.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(text.slice(start, end + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

/* -------------------------------------------------------------------------- */
/* Complaint letter                                                           */
/* -------------------------------------------------------------------------- */

export type ComplaintContext = {
  area: { slug: string; name_en: string; name_ur: string };
  today: string;
  streak: number;
  missed_last_7: number;
  last_missed_at: string | null;
  confirmations_last_7: number;
};

const complaintSchema = z.object({
  subject: z.string().trim().min(3).max(180),
  body: z.string().trim().min(60).max(2600),
});

const WORD_LIMITS = { en: [90, 240] as const, ur: [90, 260] as const };

function wordCount(text: string, lang: Lang): number {
  const cleaned = text.replace(/\[[^\]]+\]/g, " ").trim();
  const parts = cleaned.split(lang === "ur" ? /\s+/ : /\s+/).filter(Boolean);
  return parts.length;
}

export function fallbackComplaint(ctx: ComplaintContext, lang: Lang, note?: string): ComplaintResult {
  const areaName = lang === "ur" ? ctx.area.name_ur : ctx.area.name_en;
  const areaEn = ctx.area.name_en;
  const dateLabel = formatKarachiDate(ctx.today, lang);
  const lastLabel = ctx.last_missed_at ? formatKarachiDateTime(ctx.last_missed_at, lang) : null;
  const cleanNote = note?.trim().slice(0, 280);

  if (lang === "ur") {
    const streakLine =
      ctx.streak > 0
        ? `رہائشیوں نے مسلسل ${ctx.streak} دن تک پانی نہ آنے کی اطلاع دی ہے`
        : ctx.missed_last_7 > 0
          ? `رہائشیوں نے پانی نہ آنے کی شکایات درج کی ہیں`
          : `گزشتہ سات دنوں میں اس علاقے سے پانی نہ آنے کی کوئی کمیونٹی رپورٹ درج نہیں ہوئی`;
    const lastLine = lastLabel ? ` تازہ ترین رپورٹ ${lastLabel} کو درج ہوئی۔` : "";
    const noteLine = cleanNote ? `\n\nرہائشی کا اضافی نوٹ: ${cleanNote}` : "";
    const body = `بخدمت
چیف ایگزیکٹو آفیسر / شکایات ڈیسک
کراچی واٹر اینڈ سیوریج کارپوریشن (KWSC)

موضوع: ${ctx.area.name_ur}، کراچی میں پانی کی فراہمی اور صورتحال سے متعلق درخواست

محترم جناب / محترمہ،

میں [گھر/بلاک، گلی]، ${ctx.area.name_ur}، کراچی کا رہائشی ہوں۔ میں اپنے علاقے میں پانی کی فراہمی کی صورتحال کی طرف آپ کی توجہ مبذول کرانا چاہتا/چاہتی ہوں۔

${dateLabel} تک اس ایپ پر جمع کردہ کمیونٹی رپورٹس کے مطابق، ${ctx.area.name_ur} کے حوالے سے ${streakLine}۔ گزشتہ سات دنوں میں پانی نہ آنے کی ${ctx.missed_last_7} رپورٹس موصول ہوئیں اور رہائشیوں نے ${ctx.confirmations_last_7} تصدیقیں شامل کیں۔${lastLine}

ہمارے علاقے کے کئی گھروں میں پانی نہیں پہنچ رہا اور رہائشیوں کو نجی ٹینکر خریدنے پر مجبور ہونا پڑتا ہے۔ آپ سے گزارش ہے کہ ٹینکر کی فراہمی کا انتظام کریں یا متاثرہ پائپ لائن کا معائنہ اور مرمت کروائیں، اور بحالی کے متوقع وقت سے آگاہ کریں۔${noteLine}

براہ کرم جلد از جلد صورتحال سے متعلق آگاہی فراہم کریں۔

آپ کا مخلص،
[آپ کا نام]
[گھر/بلاک، گلی]، ${ctx.area.name_ur}، کراچی
[موبائل نمبر]`;
    return {
      subject: `پانی کی فراہمی سے متعلق شکایت — ${ctx.area.name_ur}، کراچی`,
      body,
      language: "ur",
      source: "fallback",
      area: ctx.area,
    };
  }

  const streakLine =
    ctx.streak > 0
      ? `residents have reported missed water for ${ctx.streak} consecutive day${ctx.streak === 1 ? "" : "s"}`
      : ctx.missed_last_7 > 0
        ? `residents have reported missed water during the past week`
        : `no missed-water report has been recorded from this area in the last seven days`;
  const lastLine = lastLabel ? ` The most recent missed-water report was filed on ${lastLabel}.` : "";
  const noteLine = cleanNote ? `\n\nAdditional note from the resident: ${cleanNote}` : "";
  const subject = `Water supply complaint and status request — ${areaName}, Karachi`;
  const body = `To,
The Chief Executive Officer / Complaints Desk
Karachi Water and Sewerage Corporation (KWSC)

Subject: ${subject}

Respected Sir/Madam,

I am a resident of [House/Block, Street], ${areaName}, Karachi. I am writing to draw your attention to the water supply situation in our neighbourhood.

According to community reports collected on this app up to ${dateLabel}, ${streakLine} in ${areaName} (${areaEn}). In the last seven days, ${ctx.missed_last_7} missed-water report${ctx.missed_last_7 === 1 ? "" : "s"} were recorded for this area, with ${ctx.confirmations_last_7} community confirmation${ctx.confirmations_last_7 === 1 ? "" : "s"} added by residents.${lastLine}

Many households are not receiving water, and residents are being forced to buy private tankers. We request that you kindly arrange tanker supply or inspect and repair the affected pipeline, and share an expected timeline for restoration.${noteLine}

We would be grateful for a status update at your earliest convenience.

Yours sincerely,
[Your name]
[House/Block, Street], ${areaName}, Karachi
[Mobile number]`;

  return {
    subject,
    body,
    language: "en",
    source: "fallback",
    area: ctx.area,
  };
}

function complaintPrompt(ctx: ComplaintContext, lang: Lang, note?: string): string {
  const ctxJson = JSON.stringify({
    area_name_en: ctx.area.name_en,
    area_name_ur: ctx.area.name_ur,
    city: "Karachi",
    today_karachi: ctx.today,
    current_consecutive_missed_days: ctx.streak,
    missed_water_reports_last_7_days: ctx.missed_last_7,
    community_confirmations_last_7_days: ctx.confirmations_last_7,
    most_recent_missed_water_report: ctx.last_missed_at ?? "none recorded in last 7 days",
    resident_note: note?.trim().slice(0, 280) || null,
  });
  const script =
    lang === "ur"
      ? "Write in natural, formal Urdu (اردو). Use the Urdu area name from the context. Use Urdu placeholders [آپ کا نام], [گھر/بلاک، گلی], [موبائل نمبر]."
      : "Write in clear, formal English. Use the English area name from the context. Use placeholders [Your name], [House/Block, Street], [Mobile number].";
  return `You are drafting a formal, polite complaint/request letter that a resident will review, edit and send themselves to the Karachi Water and Sewerage Corporation (KWSC).

Context (live community data from the Pani Aya? app — use only these numbers and facts):
${ctxJson}

Instructions:
- ${script}
- Address it to KWSC's complaints desk/CEO. Subject line + letter body.
- Request tanker supply or inspection/repair of the affected pipeline, and ask for a status update / expected restoration timeline.
- 120 to 200 words. Concise, respectful, non-abusive.
- Do NOT invent any reference number, complaint ID, ticket number, official response, deadline, or statistic not in the context.
- Do NOT claim this letter or complaint has already been submitted, registered, or forwarded. It is only being drafted.
- Do not request or include CNIC or phone numbers; keep the placeholders above.
- If the resident note is present, you may include it briefly as the resident's own note.
- Return JSON only: {"subject": "...", "body": "..."} with no markdown fences.`;
}

export async function generateComplaint(
  ctx: ComplaintContext,
  lang: Lang,
  note?: string,
): Promise<ComplaintResult> {
  const raw = await generateJson([{ text: complaintPrompt(ctx, lang, note) }], 0.35, 45_000);
  if (raw) {
    const parsed = parseJsonObject(raw);
    const checked = complaintSchema.safeParse(parsed);
    if (checked.success) {
      const { subject, body } = checked.data;
      const [minW, maxW] = WORD_LIMITS[lang];
      const words = wordCount(body, lang);
      if (words >= minW && words <= maxW) {
        return { subject, body, language: lang, source: "gemini", area: ctx.area };
      }
      console.warn(`[ai] complaint rejected: word count ${words}`);
    } else {
      console.warn("[ai] complaint rejected: schema mismatch");
    }
  }
  return fallbackComplaint(ctx, lang, note);
}

/* -------------------------------------------------------------------------- */
/* Photo triage (suggestion only)                                             */
/* -------------------------------------------------------------------------- */

const triageSchema = z.object({
  suggested_type: z.enum(["leak", "flood", "missed_water", "got_water", "pothole", "unknown"]),
  confidence: z.coerce.number().min(0).max(1),
  reason: z.string().trim().max(200).default(""),
  urgency: z.enum(URGENCY_LEVELS).catch("medium"),
});

export const TRIAGE_FAILED: TriageSuggestion = {
  ok: false,
  suggested_type: "unknown",
  confidence: 0,
  reason: "",
  urgency: null,
};

export async function triagePhoto(
  imageBase64: string,
  mimeType: "image/jpeg" | "image/png" | "image/webp",
): Promise<TriageSuggestion> {
  const prompt = `You help a civic water-reporting app in Karachi classify a resident-submitted photo and rate how urgent the problem looks.
Choose exactly one type:
- "leak": a leaking pipe, burst line, overflowing tap, or water wasting from a street main.
- "missed_water": evidence of no water, e.g. dry tap, empty bucket/tank, residents waiting with containers, dry water line. This is hard to infer from a photo, so use low confidence unless clear.
- "got_water": water flowing from a tap, filling a container or tanker delivering water.
- "flood": standing rainwater / waterlogged street or street flooding.
- "pothole": a road pothole or damaged road cavity.
- "unknown": unclear, unrelated, or you cannot tell.
Rate urgency with one of:
- "low": minor issue or water arriving normally.
- "medium": a routine leak, pothole, or missed-water report.
- "high": flooding or a significant leak affecting a street or many households.
- "critical": immediate danger to people or property (deep fast-moving flood water, road collapse, leak near electrical hazards).
Return JSON only: {"suggested_type":"...","confidence":0.0,"reason":"short reason, max 20 words","urgency":"low|medium|high|critical"}.
The resident will confirm or change the type; your answer is only a suggestion. Never invent location or official information.`;
  const raw = await generateJson(
    [{ inlineData: { data: imageBase64, mimeType } }, { text: prompt }],
    0.1,
    40_000,
  );
  if (!raw) return TRIAGE_FAILED;
  const parsed = triageSchema.safeParse(parseJsonObject(raw));
  if (!parsed.success) {
    console.warn("[ai] triage rejected: schema mismatch");
    return TRIAGE_FAILED;
  }
  return {
    ok: true,
    suggested_type: parsed.data.suggested_type as ReportType | "unknown",
    confidence: Math.max(0, Math.min(1, parsed.data.confidence)),
    reason: parsed.data.reason.slice(0, 160),
    urgency: parsed.data.urgency,
  };
}

/** Small utility used by tests/diagnostics: confirms whether Gemini is configured. */
export function isGeminiConfigured(): boolean {
  return geminiKeys().length > 0;
}
