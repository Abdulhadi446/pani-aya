import "server-only";
import { AREA_SEEDS, nearestArea, roundCoord, type AreaSeed } from "@/lib/areas";

const NOMINATIM_URL = "https://nominatim.openstreetmap.org/reverse";
const USER_AGENT = "PaniAya/1.0 (CodeStorm Karachi hackathon demo; community water reporting)";

export type ResolvedArea = {
  area: AreaSeed;
  source: "area_slug" | "nominatim" | "nearest";
  distanceKm: number | null;
  display_name: string | null;
  lat: number;
  lng: number;
};

function normalize(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
}

/** Try to match an area name from Nominatim's display name before falling back to nearest. */
function matchAreaFromText(text: string): AreaSeed | null {
  const hay = normalize(text);
  const aliases: Record<string, string[]> = {
    lyari: ["lyari"],
    "baldia-town": ["baldia"],
    mauripur: ["mauripur"],
    kharadar: ["kharadar"],
    "hijrat-colony": ["hijrat colony"],
    saddar: ["saddar"],
    "lines-area": ["lines area"],
    gizri: ["gizri"],
    clifton: ["clifton"],
    dha: ["dha", "defence housing"],
    "pakistan-chowk": ["pakistan chowk"],
    "city-railway-colony": ["city railway colony", "railway colony"],
  };
  for (const area of AREA_SEEDS) {
    const names = [normalize(area.name_en), ...(aliases[area.slug] ?? [])];
    if (names.some((n) => n.length >= 3 && hay.includes(n))) return area;
  }
  return null;
}

async function reverseGeocode(lat: number, lng: number): Promise<string | null> {
  try {
    const url = `${NOMINATIM_URL}?format=jsonv2&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}&zoom=15&addressdetails=1&accept-language=en`;
    const res = await fetch(url, {
      headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
      signal: AbortSignal.timeout(4000),
      cache: "no-store",
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { display_name?: string };
    return typeof data.display_name === "string" ? data.display_name : null;
  } catch {
    return null;
  }
}

/**
 * Resolve which seeded area a report belongs to.
 * - Explicit area slug wins (manual selection).
 * - Otherwise reverse-geocode via Nominatim, match a seeded neighbourhood name if
 *   possible, and fall back to the nearest seeded area by Haversine distance.
 * Coordinates are rounded to 4 decimals (~11 m) before returning/storing.
 */
export async function resolveArea(input: {
  areaSlug?: string | null;
  lat?: number | null;
  lng?: number | null;
}): Promise<ResolvedArea | null> {
  const lat = typeof input.lat === "number" && Number.isFinite(input.lat) ? roundCoord(input.lat) : null;
  const lng = typeof input.lng === "number" && Number.isFinite(input.lng) ? roundCoord(input.lng) : null;

  if (input.areaSlug) {
    const area = AREA_SEEDS.find((a) => a.slug === input.areaSlug);
    if (!area) return null;
    return {
      area,
      source: "area_slug",
      distanceKm: null,
      display_name: null,
      lat: lat ?? area.lat,
      lng: lng ?? area.lng,
    };
  }

  if (lat === null || lng === null) return null;

  const [geocoded] = await Promise.all([reverseGeocode(lat, lng)]);
  const nearest = nearestArea(lat, lng, AREA_SEEDS);
  if (!nearest) return null;

  if (geocoded) {
    const matched = matchAreaFromText(geocoded);
    if (matched) {
      const d = nearest.area.slug === matched.slug ? nearest.distanceKm : null;
      return { area: matched, source: "nominatim", distanceKm: d, display_name: geocoded, lat, lng };
    }
  }

  return {
    area: nearest.area,
    source: "nearest",
    distanceKm: Number(nearest.distanceKm.toFixed(2)),
    display_name: geocoded,
    lat,
    lng,
  };
}
