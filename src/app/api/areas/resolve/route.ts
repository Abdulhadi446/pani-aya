import { apiError, apiOk, clientIp } from "@/lib/api";
import { rateLimit } from "@/lib/rate-limit";
import { resolveArea } from "@/lib/server/resolve";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const ip = clientIp(req);
  if (!rateLimit(`resolve:${ip}`, 40, 10 * 60 * 1000).ok) {
    return apiError("rate_limited", 429);
  }

  const url = new URL(req.url);
  const latRaw = url.searchParams.get("lat");
  const lngRaw = url.searchParams.get("lng");
  const lat = latRaw !== null && latRaw !== "" ? Number(latRaw) : NaN;
  const lng = lngRaw !== null && lngRaw !== "" ? Number(lngRaw) : NaN;

  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    return apiError("invalid_input", 400, "lat and lng must be valid coordinates");
  }

  const resolved = await resolveArea({ lat, lng });
  if (!resolved) return apiError("no_areas", 404);

  return apiOk({
    area: resolved.area,
    source: resolved.source,
    distance_km: resolved.distanceKm,
    display_name: resolved.display_name,
    lat: resolved.lat,
    lng: resolved.lng,
  });
}
