import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Globe,
  Users,
  Eye,
  Clock,
  RefreshCw,
  Search,
  Monitor,
  Smartphone,
  Tablet,
  MapPin,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Calendar,
} from "lucide-react";
import {
  getVisitorAnalytics,
  type VisitorAnalyticsResponse,
} from "../api/analytics.api";

type RangeOption = "24h" | "7d" | "30d" | "all";

function countryCodeToFlag(code?: string | null): string {
  if (!code || code.length !== 2) return "🌍";
  const upper = code.toUpperCase();
  const codePoints = [...upper].map((c) => 127397 + c.charCodeAt(0));
  return String.fromCodePoint(...codePoints);
}

function formatDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  } catch {
    return iso;
  }
}

function formatRelative(iso: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return "just now";
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

function formatShortDay(isoDate: string): string {
  try {
    const [y, m, d] = isoDate.split("-").map(Number);
    return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      timeZone: "UTC",
    });
  } catch {
    return isoDate.slice(5);
  }
}

function formatLocation(city: string | null, region: string | null, country: string | null): string {
  const parts = [city, region, country].filter((p): p is string => Boolean(p && p.trim()));
  if (parts.length === 0) return "Unknown location";
  return [...new Set(parts)].join(", ");
}

function DeviceIcon({ device }: { device: string | null }) {
  if (device === "Mobile") return <Smartphone size={13} className="text-red-500" />;
  if (device === "Tablet") return <Tablet size={13} className="text-indigo-500" />;
  return <Monitor size={13} className="text-gray-500" />;
}

export default function VisitorsAdminPanel() {
  const [range, setRange] = useState<RangeOption>("30d");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<VisitorAnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getVisitorAnalytics({ range, search, page, limit: 20 });
      setData(res.data);
    } catch (err: any) {
      setError(err?.response?.data?.message || "Failed to load visitor analytics.");
    } finally {
      setLoading(false);
    }
  }, [range, search, page]);

  useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  };

  const maxDaily = Math.max(1, ...(data?.dailyTrend.map((d) => d.visits) || [1]));
  const maxCountry = Math.max(1, ...(data?.topCountries.map((c) => c.visits) || [1]));
  const totalDeviceVisits = Math.max(
    1,
    (data?.devices || []).reduce((acc, d) => acc + d.visits, 0),
  );

  return (
    <div className="adm-fade space-y-6">
      {/* Header Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="adm-display text-xl font-bold text-gray-900">Site Visitors &amp; Traffic</h2>
          <p className="text-xs text-gray-500 mt-0.5">
            Track total &amp; unique visitors, visit times, locations, and top pages.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex bg-white border border-gray-200 rounded overflow-hidden">
            {(
              [
                { key: "24h", label: "24h" },
                { key: "7d", label: "7d" },
                { key: "30d", label: "30d" },
                { key: "all", label: "All" },
              ] as { key: RangeOption; label: string }[]
            ).map((opt) => (
              <button
                key={opt.key}
                onClick={() => {
                  setRange(opt.key);
                  setPage(1);
                }}
                className={`px-3 py-1.5 text-xs font-semibold transition-colors ${
                  range === opt.key
                    ? "bg-red-600 text-white"
                    : "text-gray-600 hover:bg-gray-50"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            onClick={() => void loadAnalytics()}
            disabled={loading}
            className="adm-btn-ghost flex items-center gap-1.5 bg-white disabled:opacity-60"
          >
            <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded">
          {error}
        </div>
      )}

      {/* KPI Cards */}
      {data && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {[
              {
                label: "Total Visits",
                value: data.summary.totalVisits,
                sub: `${data.summary.uniqueVisitors.toLocaleString()} unique visitors`,
                icon: Eye,
                accent: "text-red-600 bg-red-50 border-red-100",
              },
              {
                label: "Unique Visitors",
                value: data.summary.uniqueVisitors,
                sub: "All-time distinct browsers",
                icon: Users,
                accent: "text-blue-600 bg-blue-50 border-blue-100",
              },
              {
                label: "Today",
                value: data.summary.todayVisits,
                sub: `${data.summary.todayUnique.toLocaleString()} unique today`,
                icon: Clock,
                accent: "text-emerald-600 bg-emerald-50 border-emerald-100",
              },
              {
                label: "Last 7 Days",
                value: data.summary.last7DaysVisits,
                sub: `${data.summary.last7DaysUnique.toLocaleString()} unique · ${data.summary.last30DaysVisits.toLocaleString()} in 30d`,
                icon: Calendar,
                accent: "text-violet-600 bg-violet-50 border-violet-100",
              },
            ].map(({ label, value, sub, icon: Icon, accent }) => (
              <div key={label} className="adm-card p-4 sm:p-5">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-[10px] font-bold uppercase tracking-[.16em] text-gray-400">
                    {label}
                  </span>
                  <div className={`w-8 h-8 rounded border flex items-center justify-center ${accent}`}>
                    <Icon size={15} />
                  </div>
                </div>
                <p className="adm-display text-3xl font-black text-gray-900">
                  {value.toLocaleString()}
                </p>
                <p className="text-[11px] text-gray-500 mt-1">{sub}</p>
              </div>
            ))}
          </div>

          {/* 14-day Trend Bar Chart */}
          <div className="adm-card p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[.18em] text-gray-400">
                  Daily Activity
                </p>
                <h3 className="adm-display text-lg font-bold text-gray-900">
                  Last 14 Days
                </h3>
              </div>
              <div className="flex items-center gap-3 text-[11px] text-gray-500">
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 bg-red-600 inline-block rounded-xs" />
                  Visits
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 bg-gray-900 inline-block rounded-xs" />
                  Unique
                </span>
              </div>
            </div>

            <div className="grid grid-cols-14 gap-1.5 items-end h-36 pt-4">
              {data.dailyTrend.map((day) => {
                const visitsPct = Math.round((day.visits / maxDaily) * 100);
                const uniquePct = Math.round((day.uniqueVisitors / maxDaily) * 100);
                return (
                  <div
                    key={day.date}
                    className="flex flex-col items-center gap-1.5 h-full justify-end group"
                    title={`${formatShortDay(day.date)}: ${day.visits} visits, ${day.uniqueVisitors} unique`}
                  >
                    <div className="w-full flex items-end justify-center gap-[2px] flex-1">
                      <div
                        className="w-1/2 bg-red-600/90 group-hover:bg-red-700 rounded-t-xs transition-all"
                        style={{ height: `${day.visits > 0 ? Math.max(6, visitsPct) : 2}%` }}
                      />
                      <div
                        className="w-1/2 bg-gray-900/80 group-hover:bg-black rounded-t-xs transition-all"
                        style={{ height: `${day.uniqueVisitors > 0 ? Math.max(6, uniquePct) : 2}%` }}
                      />
                    </div>
                    <span className="text-[9px] text-gray-400 font-medium truncate w-full text-center">
                      {day.date.slice(8)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Breakdown Row: Locations / Pages / Devices */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Top Countries */}
            <div className="adm-card p-5">
              <div className="flex items-center gap-2 mb-4">
                <Globe size={15} className="text-red-600" />
                <h3 className="adm-display text-base font-bold text-gray-900">Top Locations</h3>
              </div>
              {data.topCountries.length === 0 ? (
                <p className="text-xs text-gray-400 italic">No location data yet.</p>
              ) : (
                <div className="space-y-3">
                  {data.topCountries.map((c) => (
                    <div key={c.country}>
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="font-medium text-gray-800 truncate flex items-center gap-1.5">
                          <span>{countryCodeToFlag(c.countryCode)}</span>
                          <span className="truncate">{c.country}</span>
                        </span>
                        <span className="text-gray-500 font-semibold shrink-0 ml-2">
                          {c.visits.toLocaleString()}
                          <span className="text-[10px] text-gray-400 font-normal">
                            {" "}
                            ({c.uniqueVisitors}u)
                          </span>
                        </span>
                      </div>
                      <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-red-600 rounded-full"
                          style={{ width: `${Math.max(4, (c.visits / maxCountry) * 100)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Top Pages */}
            <div className="adm-card p-5">
              <div className="flex items-center gap-2 mb-4">
                <ExternalLink size={15} className="text-red-600" />
                <h3 className="adm-display text-base font-bold text-gray-900">Top Pages</h3>
              </div>
              {data.topPages.length === 0 ? (
                <p className="text-xs text-gray-400 italic">No page visits recorded yet.</p>
              ) : (
                <div className="space-y-2.5">
                  {data.topPages.map((p) => (
                    <div
                      key={p.path}
                      className="flex items-center justify-between gap-2 text-xs border-b border-gray-50 pb-2 last:border-0 last:pb-0"
                    >
                      <Link
                        to={p.path}
                        className="text-gray-700 hover:text-red-600 truncate font-medium"
                        title={p.path}
                      >
                        {p.path}
                      </Link>
                      <span className="text-gray-500 font-semibold shrink-0">
                        {p.visits.toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Devices */}
            <div className="adm-card p-5">
              <div className="flex items-center gap-2 mb-4">
                <Monitor size={15} className="text-red-600" />
                <h3 className="adm-display text-base font-bold text-gray-900">Devices</h3>
              </div>
              {data.devices.length === 0 ? (
                <p className="text-xs text-gray-400 italic">No device data yet.</p>
              ) : (
                <div className="space-y-3">
                  {data.devices.map((d) => {
                    const pct = Math.round((d.visits / totalDeviceVisits) * 100);
                    return (
                      <div key={d.device}>
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="flex items-center gap-1.5 font-medium text-gray-800">
                            <DeviceIcon device={d.device} />
                            {d.device}
                          </span>
                          <span className="text-gray-500 font-semibold">
                            {pct}% ({d.visits.toLocaleString()})
                          </span>
                        </div>
                        <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-gray-900 rounded-full"
                            style={{ width: `${Math.max(4, pct)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Recent Visits Log */}
          <div className="adm-card">
            <div className="p-4 sm:p-5 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="adm-display text-lg font-bold text-gray-900">Recent Visits</h3>
                <p className="text-xs text-gray-500">
                  Showing {data.recentVisits.items.length} of{" "}
                  {data.recentVisits.total.toLocaleString()} visits
                </p>
              </div>
              <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
                <div className="relative">
                  <Search
                    size={13}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                  />
                  <input
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    placeholder="Filter city, country, page…"
                    className="pl-8 pr-3 py-1.5 text-xs bg-white border border-gray-200 rounded focus:outline-none focus:border-red-500 w-56"
                  />
                </div>
                <button type="submit" className="adm-btn-red py-1.5">
                  Search
                </button>
              </form>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-gray-50 border-b border-gray-100 text-[10px] font-bold uppercase tracking-[.14em] text-gray-500">
                  <tr>
                    <th className="px-4 py-3">Time Visited</th>
                    <th className="px-4 py-3">Location</th>
                    <th className="px-4 py-3">Page</th>
                    <th className="px-4 py-3">Device</th>
                    <th className="px-4 py-3">Visitor / IP</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {data.recentVisits.items.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-gray-400 italic">
                        No visits match this filter yet.
                      </td>
                    </tr>
                  ) : (
                    data.recentVisits.items.map((v) => (
                      <tr key={v.id} className="hover:bg-gray-50/70 transition-colors">
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="font-medium text-gray-900">
                            {formatDateTime(v.visitedAt)}
                          </div>
                          <div className="text-[10px] text-gray-400">
                            {formatRelative(v.visitedAt)}
                            {v.timezone ? ` · ${v.timezone}` : ""}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1.5 font-medium text-gray-800">
                            <span>{countryCodeToFlag(v.countryCode)}</span>
                            <span>{formatLocation(v.city, v.region, v.country)}</span>
                          </div>
                          {!v.city && !v.region && !v.country && (
                            <span className="inline-flex items-center gap-1 text-[10px] text-gray-400">
                              <MapPin size={10} /> Unavailable
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 max-w-[240px]">
                          <Link
                            to={v.path}
                            className="text-red-600 hover:text-red-800 font-medium truncate block"
                            title={v.path}
                          >
                            {v.path}
                          </Link>
                          {v.referrer && (
                            <div
                              className="text-[10px] text-gray-400 truncate"
                              title={v.referrer}
                            >
                              from {v.referrer}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="flex items-center gap-1.5 text-gray-700">
                            <DeviceIcon device={v.device} />
                            <span>{v.device || "Unknown"}</span>
                          </div>
                          <div className="text-[10px] text-gray-400">
                            {[v.browser, v.os].filter(Boolean).join(" · ")}
                          </div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap font-mono text-[11px] text-gray-500">
                          <div>#{v.visitorShortId}</div>
                          {v.ipMasked && (
                            <div className="text-[10px] text-gray-400">{v.ipMasked}</div>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {data.recentVisits.totalPages > 1 && (
              <div className="px-4 py-3 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
                <span>
                  Page {data.recentVisits.page} of {data.recentVisits.totalPages}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="adm-btn-ghost flex items-center gap-1 py-1 px-2.5 disabled:opacity-40"
                  >
                    <ChevronLeft size={13} /> Prev
                  </button>
                  <button
                    disabled={page >= data.recentVisits.totalPages}
                    onClick={() => setPage((p) => p + 1)}
                    className="adm-btn-ghost flex items-center gap-1 py-1 px-2.5 disabled:opacity-40"
                  >
                    Next <ChevronRight size={13} />
                  </button>
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {!data && loading && (
        <div className="adm-card p-10 text-center text-sm text-gray-400">
          Loading visitor analytics…
        </div>
      )}
    </div>
  );
}
