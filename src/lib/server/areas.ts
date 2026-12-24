import "server-only";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { karachiDate, lastNDates } from "@/lib/dates";
import { computeMissedStreak } from "@/lib/streak";
import { missedHeatWindow } from "@/lib/heatmap";
import type {
  AppStats,
  Area,
  AreaDetail,
  AreaSummary,
  PublicReport,
  ReportRow,
} from "@/lib/types";

const REPORT_COLUMNS =
  "id,area_id,type,status,note,photo_url,ai_label,ai_confidence,ai_reason,ai_urgency,lat,lng,admin_note,eta_text,report_date,is_demo,created_at,updated_at,resolved_at";

function stripDevice(report: ReportRow): Omit<PublicReport, "confirmations" | "area_slug" | "area_name_en" | "area_name_ur"> {
  const { device_id: _device, ...rest } = report;
  void _device;
  return rest;
}

export async function getAllAreas(): Promise<Area[]> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("areas")
    .select("id,slug,name_en,name_ur,lat,lng,is_demo,created_at")
    .order("name_en", { ascending: true });
  if (error) throw new Error(`Failed to load areas: ${error.message}`);
  return (data ?? []) as Area[];
}

/** Fetch the full public dataset (small demo scale) and compute derived views. */
async function loadDataset(): Promise<{ areas: Area[]; reports: ReportRow[]; confirmCounts: Map<string, number> }> {
  const supabase = getSupabaseAdmin();
  const [areasRes, reportsRes, confRes] = await Promise.all([
    supabase.from("areas").select("id,slug,name_en,name_ur,lat,lng,is_demo,created_at"),
    supabase
      .from("reports")
      .select(`${REPORT_COLUMNS},device_id`)
      .order("created_at", { ascending: false })
      .limit(2000),
    supabase.from("confirmations").select("report_id").limit(20000),
  ]);
  if (areasRes.error) throw new Error(`Failed to load areas: ${areasRes.error.message}`);
  if (reportsRes.error) throw new Error(`Failed to load reports: ${reportsRes.error.message}`);
  if (confRes.error) throw new Error(`Failed to load confirmations: ${confRes.error.message}`);

  const counts = new Map<string, number>();
  for (const row of (confRes.data ?? []) as { report_id: string }[]) {
    counts.set(row.report_id, (counts.get(row.report_id) ?? 0) + 1);
  }
  return {
    areas: (areasRes.data ?? []) as Area[],
    reports: (reportsRes.data ?? []) as ReportRow[],
    confirmCounts: counts,
  };
}

function buildPublicReports(
  reports: ReportRow[],
  areas: Area[],
  confirmCounts: Map<string, number>,
): PublicReport[] {
  const areaById = new Map(areas.map((a) => [a.id, a]));
  return reports.map((r) => {
    const area = areaById.get(r.area_id);
    return {
      ...stripDevice(r),
      confirmations: confirmCounts.get(r.id) ?? 0,
      area_slug: area?.slug ?? "",
      area_name_en: area?.name_en ?? "",
      area_name_ur: area?.name_ur ?? "",
    };
  });
}

function buildSummaries(areas: Area[], reports: ReportRow[], today: string): AreaSummary[] {
  const byArea = new Map<string, ReportRow[]>();
  for (const r of reports) {
    const list = byArea.get(r.area_id);
    if (list) list.push(r);
    else byArea.set(r.area_id, [r]);
  }

  return areas.map((area) => {
    const list = byArea.get(area.id) ?? [];
    const todayList = list.filter((r) => r.report_date === today);
    const heat = missedHeatWindow(list, today, 7);
    const activeMissed = list.filter((r) => r.type === "missed_water" && r.status !== "resolved");
    const etaSource = activeMissed
      .filter((r) => r.eta_text && r.eta_text.trim().length > 0)
      .sort((a, b) => (a.created_at < b.created_at ? 1 : -1))[0];
    const lastReport = list.reduce<string | null>(
      (latest, r) => (!latest || r.created_at > latest ? r.created_at : latest),
      null,
    );
    return {
      ...area,
      streak: computeMissedStreak(list, today),
      active_missed: activeMissed.length,
      missed_today: todayList.filter((r) => r.type === "missed_water").length,
      got_today: todayList.some((r) => r.type === "got_water"),
      missed_last_7: heat.total,
      report_count_today: todayList.length,
      last_report_at: lastReport,
      eta_text: etaSource?.eta_text ?? null,
    };
  });
}

export function sortSummaries(summaries: AreaSummary[]): AreaSummary[] {
  return [...summaries].sort((a, b) => {
    if (b.streak !== a.streak) return b.streak - a.streak;
    if (b.active_missed !== a.active_missed) return b.active_missed - a.active_missed;
    return a.name_en.localeCompare(b.name_en);
  });
}

export type AreaDataPayload = {
  today: string;
  summaries: AreaSummary[];
  reports: PublicReport[];
};

/** Areas sorted for map/home lists (by streak, then active missed, then name). */
export async function getAreasData(): Promise<AreaDataPayload> {
  const today = karachiDate();
  const { areas, reports, confirmCounts } = await loadDataset();
  const summaries = sortSummaries(buildSummaries(areas, reports, today));
  return { today, summaries, reports: buildPublicReports(reports, areas, confirmCounts) };
}

export async function getAreaDetail(slug: string): Promise<AreaDetail | null> {
  const today = karachiDate();
  const { areas, reports, confirmCounts } = await loadDataset();
  const area = areas.find((a) => a.slug === slug);
  if (!area) return null;

  const areaReports = reports.filter((r) => r.area_id === area.id);
  const summary = buildSummaries([area], reports, today)[0]!;
  const pub = buildPublicReports(areaReports, areas, confirmCounts).sort((a, b) =>
    a.created_at < b.created_at ? 1 : -1,
  );
  const window = lastNDates(today, 7);
  const heat = missedHeatWindow(areaReports, today, 7);
  return {
    area,
    summary,
    reports: pub,
    window,
    missed_by_day: heat.byDay,
    today,
  };
}

export async function getAppStats(): Promise<AppStats> {
  const today = karachiDate();
  const { areas, reports } = await loadDataset();
  const summaries = buildSummaries(areas, reports, today);
  const longest = sortSummaries(summaries)[0];
  const last24 = Date.now() - 24 * 60 * 60 * 1000;
  return {
    reports_today: reports.filter((r) => r.report_date === today).length,
    areas_missed_today: summaries.filter((s) => s.missed_today > 0).length,
    longest_streak: longest?.streak ?? 0,
    longest_streak_area:
      longest && longest.streak > 0
        ? { slug: longest.slug, name_en: longest.name_en, name_ur: longest.name_ur }
        : null,
    active_missed: reports.filter((r) => r.type === "missed_water" && r.status !== "resolved").length,
    resolved_last_24h: reports.filter(
      (r) => r.status === "resolved" && r.resolved_at && new Date(r.resolved_at).getTime() >= last24,
    ).length,
  };
}

/** Live context numbers for an area, used by the complaint letter generator. */
export async function getAreaComplaintContext(slug: string) {
  const today = karachiDate();
  const { areas, reports, confirmCounts } = await loadDataset();
  const area = areas.find((a) => a.slug === slug);
  if (!area) return null;
  const areaReports = reports.filter((r) => r.area_id === area.id);
  const window = new Set(lastNDates(today, 7));
  const missedInWindow = areaReports.filter(
    (r) => r.type === "missed_water" && window.has(r.report_date),
  );
  const lastMissed = missedInWindow.reduce<string | null>(
    (latest, r) => (!latest || r.created_at > latest ? r.created_at : latest),
    null,
  );
  const totalConfirmations = missedInWindow.reduce((sum, r) => sum + (confirmCounts.get(r.id) ?? 0), 0);
  return {
    area,
    today,
    streak: computeMissedStreak(areaReports, today),
    missed_last_7: missedInWindow.length,
    last_missed_at: lastMissed,
    confirmations_last_7: totalConfirmations,
    active_missed: areaReports.filter((r) => r.type === "missed_water" && r.status !== "resolved").length,
  };
}

/** Admin dataset: all reports (without device_id), sorted for the queue. */
export async function getAdminData(): Promise<{
  today: string;
  summaries: AreaSummary[];
  reports: PublicReport[];
  stats: AppStats;
}> {
  const today = karachiDate();
  const { areas, reports, confirmCounts } = await loadDataset();
  const summaries = buildSummaries(areas, reports, today);
  const pub = buildPublicReports(reports, areas, confirmCounts);
  const last24 = Date.now() - 24 * 60 * 60 * 1000;
  const sortedAll = sortSummaries(summaries);
  const longest = sortedAll[0];
  const stats: AppStats = {
    reports_today: reports.filter((r) => r.report_date === today).length,
    areas_missed_today: summaries.filter((s) => s.missed_today > 0).length,
    longest_streak: longest?.streak ?? 0,
    longest_streak_area:
      longest && longest.streak > 0
        ? { slug: longest.slug, name_en: longest.name_en, name_ur: longest.name_ur }
        : null,
    active_missed: reports.filter((r) => r.type === "missed_water" && r.status !== "resolved").length,
    resolved_last_24h: reports.filter(
      (r) => r.status === "resolved" && r.resolved_at && new Date(r.resolved_at).getTime() >= last24,
    ).length,
  };

  // Queue order: active missed-water first (new/seen/dispatched), then other types; within that newest & most confirmed first.
  const rank = (r: PublicReport) => {
    if (r.type === "missed_water" && r.status !== "resolved") {
      return r.status === "new" ? 0 : r.status === "seen" ? 1 : 2;
    }
    if (r.status !== "resolved") return 3;
    return 4;
  };
  pub.sort((a, b) => {
    const ra = rank(a);
    const rb = rank(b);
    if (ra !== rb) return ra - rb;
    if (b.confirmations !== a.confirmations) return b.confirmations - a.confirmations;
    return a.created_at < b.created_at ? 1 : -1;
  });

  return { today, summaries: sortedAll, reports: pub, stats };
}
