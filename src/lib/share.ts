import type { Lang } from "./types";

/** Build the WhatsApp share caption for an area page (app link handled by caller). */
export function buildAreaShareText(lang: Lang, areaName: string, streak: number, url: string): string {
  if (lang === "ur") {
    return streak > 0
      ? `${areaName}: مقامی رہائشیوں کے مطابق ${streak} دن سے پانی نہیں آیا۔ اسٹریک دیکھیں اور تصدیق کریں — پانی آیا؟ (کمیونٹی ڈیٹا، سرکاری KWSC ڈیٹا نہیں): ${url}`
      : `${areaName}: اس وقت پانی نہ آنے کا کوئی فعال اسٹریک نہیں۔ کمیونٹی رپورٹس دیکھیں اور اپنی رپورٹ شامل کریں — پانی آیا؟ (کمیونٹی ڈیٹا، سرکاری KWSC ڈیٹا نہیں): ${url}`;
  }
  return streak > 0
    ? `${areaName}: ${streak} ${streak === 1 ? "day" : "days"} of missed water reported by residents. See the streak and add your confirmation on Pani Aya? (community data, not official KWSC): ${url}`
    : `${areaName}: no active missed-water streak right now. See community reports and add yours on Pani Aya? (community data, not official KWSC): ${url}`;
}

export function buildComplaintShareText(lang: Lang, subject: string, body: string, url: string): string {
  if (lang === "ur") {
    return `${subject}\n\n${body}\n\n— پانی آیا؟ (آزاد کمیونٹی ٹول، KWSC نہیں): ${url}`;
  }
  return `${subject}\n\n${body}\n\n— Drafted with Pani Aya? (independent community tool, not KWSC): ${url}`;
}

export function whatsappUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
