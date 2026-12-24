import type { Lang } from "./types";

export type AreaSeed = {
  slug: string;
  name_en: string;
  name_ur: string;
  lat: number;
  lng: number;
};

/**
 * 12 real Karachi neighbourhoods referenced in local reporting and public
 * complaints about water supply. Coordinates are approximate neighbourhood
 * centres for map display and nearest-area fallback only.
 */
export const AREA_SEEDS: AreaSeed[] = [
  { slug: "lyari", name_en: "Lyari", name_ur: "لیاری", lat: 24.872, lng: 66.995 },
  { slug: "baldia-town", name_en: "Baldia Town", name_ur: "بلدیہ ٹاؤن", lat: 24.912, lng: 66.972 },
  { slug: "mauripur", name_en: "Mauripur", name_ur: "ماڑی پور", lat: 24.861, lng: 66.923 },
  { slug: "kharadar", name_en: "Kharadar", name_ur: "کھارادر", lat: 24.85, lng: 67.005 },
  { slug: "hijrat-colony", name_en: "Hijrat Colony", name_ur: "ہجرت کالونی", lat: 24.854, lng: 67.013 },
  { slug: "saddar", name_en: "Saddar", name_ur: "صدر", lat: 24.855, lng: 67.025 },
  { slug: "lines-area", name_en: "Lines Area", name_ur: "لائنز ایریا", lat: 24.866, lng: 67.038 },
  { slug: "gizri", name_en: "Gizri", name_ur: "گزری", lat: 24.808, lng: 67.055 },
  { slug: "clifton", name_en: "Clifton", name_ur: "کلفٹن", lat: 24.813, lng: 67.03 },
  { slug: "dha", name_en: "DHA", name_ur: "ڈی ایچ اے", lat: 24.8005, lng: 67.048 },
  { slug: "pakistan-chowk", name_en: "Pakistan Chowk", name_ur: "پاکستان چوک", lat: 24.856, lng: 67.017 },
  { slug: "city-railway-colony", name_en: "City Railway Colony", name_ur: "سٹی ریلوے کالونی", lat: 24.853, lng: 67.001 },
];

export type SeasonalHotspot = {
  id: string;
  name_en: string;
  name_ur: string;
  lat: number;
  lng: number;
  note_en: string;
  note_ur: string;
};

/**
 * Seasonal demo overlay only. These are NOT live flood reports and not
 * current conditions; they illustrate known waterlogging locations from
 * KMC's monsoon report (off-season in December).
 */
export const SEASONAL_HOTSPOTS: SeasonalHotspot[] = [
  {
    id: "hotspot-nursery",
    name_en: "Nursery (seasonal demo)",
    name_ur: "نرسری (موسمی ڈیمو)",
    lat: 24.872,
    lng: 67.064,
    note_en: "Known monsoon waterlogging point — demo illustration, not a live report.",
    note_ur: "بارش کے موسم میں پانی جمع ہونے کا معروف مقام — ڈیمو مثال، لائیو رپورٹ نہیں۔",
  },
  {
    id: "hotspot-nipa",
    name_en: "NIPA Chowrangi (seasonal demo)",
    name_ur: "نیپا چورنگی (موسمی ڈیمو)",
    lat: 24.913,
    lng: 67.093,
    note_en: "Known monsoon waterlogging point — demo illustration, not a live report.",
    note_ur: "بارش کے موسم میں پانی جمع ہونے کا معروف مقام — ڈیمو مثال، لائیو رپورٹ نہیں۔",
  },
  {
    id: "hotspot-karsaz",
    name_en: "Karsaz (seasonal demo)",
    name_ur: "کارساز (موسمی ڈیمو)",
    lat: 24.874,
    lng: 67.086,
    note_en: "Known monsoon waterlogging point — demo illustration, not a live report.",
    note_ur: "بارش کے موسم میں پانی جمع ہونے کا معروف مقام — ڈیمو مثال، لائیو رپورٹ نہیں۔",
  },
  {
    id: "hotspot-cheel",
    name_en: "Cheel Chowk, Lyari (seasonal demo)",
    name_ur: "چیل چوک، لیاری (موسمی ڈیمو)",
    lat: 24.866,
    lng: 66.997,
    note_en: "Known monsoon waterlogging point — demo illustration, not a live report.",
    note_ur: "بارش کے موسم میں پانی جمع ہونے کا معروف مقام — ڈیمو مثال، لائیو رپورٹ نہیں۔",
  },
];

export function areaName(
  area: { name_en: string; name_ur: string },
  lang: Lang,
): string {
  return lang === "ur" ? area.name_ur : area.name_en;
}

/** Haversine distance in kilometres. */
export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function nearestArea<T extends { lat: number; lng: number }>(
  lat: number,
  lng: number,
  areas: T[],
): { area: T; distanceKm: number } | null {
  if (!areas.length) return null;
  let best = areas[0];
  let bestD = haversineKm(lat, lng, best.lat, best.lng);
  for (let i = 1; i < areas.length; i++) {
    const d = haversineKm(lat, lng, areas[i].lat, areas[i].lng);
    if (d < bestD) {
      best = areas[i];
      bestD = d;
    }
  }
  return { area: best, distanceKm: bestD };
}

/** Round coordinates to ~11 m before storing. */
export function roundCoord(value: number): number {
  return Math.round(value * 10000) / 10000;
}
