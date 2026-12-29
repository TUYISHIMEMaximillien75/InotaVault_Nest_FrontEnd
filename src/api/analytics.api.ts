import authApi from "./axios";

export interface VisitorSummary {
  totalVisits: number;
  uniqueVisitors: number;
  todayVisits: number;
  todayUnique: number;
  last7DaysVisits: number;
  last7DaysUnique: number;
  last30DaysVisits: number;
  last30DaysUnique: number;
}

export interface DailyVisitPoint {
  date: string;
  visits: number;
  uniqueVisitors: number;
}

export interface TopCountry {
  country: string;
  countryCode: string | null;
  visits: number;
  uniqueVisitors: number;
}

export interface TopPage {
  path: string;
  visits: number;
  uniqueVisitors: number;
}

export interface DeviceStat {
  device: string;
  visits: number;
}

export interface RecentVisitItem {
  id: string;
  visitorShortId: string;
  path: string;
  referrer: string | null;
  ipMasked: string | null;
  country: string | null;
  countryCode: string | null;
  region: string | null;
  city: string | null;
  timezone: string | null;
  device: string | null;
  browser: string | null;
  os: string | null;
  visitedAt: string;
}

export interface VisitorAnalyticsResponse {
  range: string;
  summary: VisitorSummary;
  dailyTrend: DailyVisitPoint[];
  topCountries: TopCountry[];
  topPages: TopPage[];
  devices: DeviceStat[];
  recentVisits: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    items: RecentVisitItem[];
  };
}

export function trackSiteVisit(payload: {
  path: string;
  referrer?: string;
  visitorId?: string;
  sessionId?: string;
}) {
  const baseUrl = (import.meta.env.VITE_API_URL || "").replace(/\/+$/, "");
  if (!baseUrl) return;
  try {
    void fetch(`${baseUrl}/analytics/visit`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      keepalive: true,
    }).catch(() => {
      // Never surface analytics errors to users
    });
  } catch {
    // Ignore
  }
}

export function getVisitorAnalytics(params: {
  range?: "24h" | "7d" | "30d" | "all";
  search?: string;
  page?: number;
  limit?: number;
}) {
  return authApi.get<VisitorAnalyticsResponse>("/admin/analytics/visitors", {
    params,
  });
}
