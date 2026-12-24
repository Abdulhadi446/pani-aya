export type Lang = "en" | "ur";

export const REPORT_TYPES = ["leak", "flood", "missed_water", "got_water", "pothole"] as const;
export type ReportType = (typeof REPORT_TYPES)[number];

export const REPORT_STATUSES = ["new", "seen", "dispatched", "resolved"] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

export type PublicStatus = "new" | "in_progress" | "fixed";

/** Map an internal workflow status to the three public map states. */
export function publicStatus(status: ReportStatus): PublicStatus {
  if (status === "resolved") return "fixed";
  if (status === "seen" || status === "dispatched") return "in_progress";
  return "new";
}

export const URGENCY_LEVELS = ["low", "medium", "high", "critical"] as const;
export type UrgencyLevel = (typeof URGENCY_LEVELS)[number];

export const TANKER_STATUSES = ["queued", "dispatched", "completed", "cancelled"] as const;
export type TankerStatus = (typeof TANKER_STATUSES)[number];

export const TANKER_ACTIVE_STATUSES: TankerStatus[] = ["queued", "dispatched"];

export type Area = {
  id: string;
  slug: string;
  name_en: string;
  name_ur: string;
  lat: number;
  lng: number;
  is_demo: boolean;
  created_at: string;
};

export type ReportRow = {
  id: string;
  area_id: string;
  type: ReportType;
  status: ReportStatus;
  note: string | null;
  photo_url: string | null;
  ai_label: string | null;
  ai_confidence: number | null;
  ai_reason: string | null;
  ai_urgency: UrgencyLevel | null;
  lat: number | null;
  lng: number | null;
  device_id: string;
  admin_note: string | null;
  eta_text: string | null;
  report_date: string;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
  resolved_at: string | null;
};

/** Public report shape — never includes device_id. */
export type PublicReport = Omit<ReportRow, "device_id"> & {
  confirmations: number;
  area_slug: string;
  area_name_en: string;
  area_name_ur: string;
};

export type AreaSummary = Area & {
  streak: number;
  active_missed: number;
  missed_today: number;
  got_today: boolean;
  missed_last_7: number;
  report_count_today: number;
  last_report_at: string | null;
  eta_text: string | null;
};

export type AreaDetail = {
  area: Area;
  summary: AreaSummary;
  reports: PublicReport[];
  /** Karachi dates (oldest → newest) for the 7-day window ending today. */
  window: string[];
  missed_by_day: Record<string, number>;
  today: string;
};

export type AppStats = {
  reports_today: number;
  areas_missed_today: number;
  longest_streak: number;
  longest_streak_area: { slug: string; name_en: string; name_ur: string } | null;
  active_missed: number;
  resolved_last_24h: number;
};

export type WeatherAdviceLevel = "rain_likely" | "rain_possible" | "dry" | "unavailable";

export type WeatherInfo = {
  available: boolean;
  temperature: number | null;
  rain_now: number | null;
  max_probability: number | null;
  total_precip: number | null;
  level: WeatherAdviceLevel;
  fetched_at: string;
};

export type ComplaintResult = {
  subject: string;
  body: string;
  language: Lang;
  source: "gemini" | "fallback";
  area: { slug: string; name_en: string; name_ur: string };
};

export type TriageSuggestion = {
  ok: boolean;
  suggested_type: ReportType | "unknown";
  confidence: number;
  reason: string;
  urgency: UrgencyLevel | null;
};

export type PublicTankerRequest = {
  id: string;
  area_slug: string;
  area_name_en: string;
  area_name_ur: string;
  status: TankerStatus;
  note: string | null;
  created_at: string;
  updated_at: string;
  /** Position among queued requests (1 = next); null once dispatched/completed. */
  position: number | null;
  is_demo: boolean;
  is_mine: boolean;
};

export type TankerQueuePayload = {
  today: string;
  queue: PublicTankerRequest[];
  mine: PublicTankerRequest | null;
  counts: { queued: number; dispatched: number; completed: number };
};
