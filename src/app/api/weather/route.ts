import { apiOk } from "@/lib/api";
import { getWeather } from "@/lib/server/weather";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const weather = await getWeather();
  return apiOk({ weather });
}
