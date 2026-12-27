import { useEffect, useState } from "react";
import {
  KeyRound,
  ArrowLeftRight,
  RefreshCw,
  Activity,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  RotateCcw,
  Zap,
} from "lucide-react";
import {
  getGroqStatus,
  swapGroqKey,
  testGroqKey,
  resetGroqUsage,
  type GroqKeySlot,
  type GroqSlotStatus,
  type GroqStatusResponse,
} from "../api/groq.api";

function formatNumber(n: number | null | undefined): string {
  if (n === null || n === undefined) return "—";
  return n.toLocaleString();
}

function formatDateTime(iso: string | null): string {
  if (!iso) return "Never";
  try {
    return new Date(iso).toLocaleString("en-GB", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  } catch {
    return iso;
  }
}

function formatCountdown(iso: string | null, nowMs: number): string | null {
  if (!iso) return null;
  const target = new Date(iso).getTime();
  if (!Number.isFinite(target)) return null;
  const diffSec = Math.floor((target - nowMs) / 1000);
  if (diffSec <= 0) return "Reset window passed";
  const hrs = Math.floor(diffSec / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  const secs = diffSec % 60;
  if (hrs > 0) return `Resets in ${hrs}h ${mins}m ${secs}s`;
  if (mins > 0) return `Resets in ${mins}m ${secs}s`;
  return `Resets in ${secs}s`;
}

export default function GroqKeysAdminPanel() {
  const [status, setStatus] = useState<GroqStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [swapping, setSwapping] = useState(false);
  const [testingSlot, setTestingSlot] = useState<GroqKeySlot | null>(null);
  const [resetting, setResetting] = useState(false);
  const [notice, setNotice] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);
  const [nowMs, setNowMs] = useState(Date.now());

  const load = async () => {
    setLoading(true);
    try {
      const res = await getGroqStatus();
      setStatus(res.data);
    } catch {
      setNotice({
        type: "err",
        text: "Failed to load Groq API key status.",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    const tick = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(tick);
  }, []);

  const handleSwap = async (targetSlot?: GroqKeySlot) => {
    setSwapping(true);
    setNotice(null);
    try {
      const res = await swapGroqKey(targetSlot);
      setStatus(res.data);
      setNotice({
        type: "ok",
        text: `Active Groq API key switched to ${res.data.activeSlot.toUpperCase()}.`,
      });
    } catch (err: any) {
      setNotice({
        type: "err",
        text:
          err?.response?.data?.message ||
          "Could not switch Groq API key. Ensure the backup key is set in .env.",
      });
    } finally {
      setSwapping(false);
    }
  };

  const handleTest = async (slot: GroqKeySlot) => {
    setTestingSlot(slot);
    setNotice(null);
    try {
      const res = await testGroqKey(slot);
      if (res.data?.status) setStatus(res.data.status);
      setNotice({
        type: res.data.ok ? "ok" : "err",
        text: res.data.ok
          ? `${slot.toUpperCase()} key is healthy (${res.data.model}). Live rate limits updated.`
          : `${slot.toUpperCase()} key returned HTTP ${res.data.statusCode || "error"}: ${res.data.message}`,
      });
    } catch {
      setNotice({
        type: "err",
        text: `Failed to test ${slot.toUpperCase()} key.`,
      });
    } finally {
      setTestingSlot(null);
    }
  };

  const handleResetUsage = async (slot?: GroqKeySlot) => {
    const label = slot ? `${slot.toUpperCase()} key` : "both keys";
    if (!window.confirm(`Reset tracked token counters for ${label}?`)) return;
    setResetting(true);
    setNotice(null);
    try {
      const res = await resetGroqUsage(slot);
      setStatus(res.data);
      setNotice({
        type: "ok",
        text: `Token counters reset for ${label}.`,
      });
    } catch {
      setNotice({ type: "err", text: "Failed to reset usage counters." });
    } finally {
      setResetting(false);
    }
  };

  if (loading && !status) {
    return (
      <div className="py-12 flex items-center justify-center gap-2 text-sm text-gray-500">
        <Loader2 size={16} className="animate-spin text-red-600" />
        Loading AI key status…
      </div>
    );
  }

  const totalTokensAll = (status?.slots || []).reduce(
    (sum, s) => sum + (s.totalTokens || 0),
    0
  );
  const totalRequestsAll = (status?.slots || []).reduce(
    (sum, s) => sum + (s.requestsCount || 0),
    0
  );

  return (
    <div className="adm-fade space-y-6">
      {/* ── Top Summary + Actions ── */}
      <div className="adm-card p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <KeyRound size={17} className="text-red-600" />
            <h2 className="adm-display text-xl font-bold text-gray-900">
              Groq AI Key Manager
            </h2>
            <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200 rounded">
              Active: {status?.activeSlot?.toUpperCase()}
            </span>
          </div>
          <p className="text-xs text-gray-500">
            Primary model: <strong className="text-gray-700">{status?.configuredModel}</strong>
            {" · "}Fallback model: <strong className="text-gray-700">{status?.fallbackModel}</strong>
            {" · "}Auto-failovers: <strong className="text-gray-700">{status?.totalFailovers ?? 0}</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleSwap()}
            disabled={swapping}
            className="adm-btn-red inline-flex items-center gap-1.5 px-4 py-2 cursor-pointer disabled:opacity-50"
          >
            {swapping ? (
              <Loader2 size={13} className="animate-spin" />
            ) : (
              <ArrowLeftRight size={13} />
            )}
            Swap Active Key
          </button>

          <button
            type="button"
            onClick={() => void load()}
            className="adm-btn-ghost inline-flex items-center gap-1.5 px-3 py-2 cursor-pointer"
          >
            <RefreshCw size={13} /> Refresh
          </button>

          <button
            type="button"
            onClick={() => void handleResetUsage()}
            disabled={resetting}
            className="adm-btn-ghost inline-flex items-center gap-1.5 px-3 py-2 cursor-pointer disabled:opacity-50"
          >
            <RotateCcw size={13} /> Reset Counters
          </button>
        </div>
      </div>

      {/* ── Overall Strip ── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="adm-card p-4 bg-blue-50 border-blue-100 flex items-center gap-3">
          <div className="w-10 h-10 bg-white rounded-full flex items-center justify-center shadow-sm">
            <Zap size={17} className="text-blue-600" />
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-gray-500">
              Total Tracked Tokens
            </p>
            <p className="adm-display text-2xl font-black text-gray-900 leading-none mt-1">
              {formatNumber(totalTokensAll)}
            </p>
          </div>
        </div>

        <div className="adm-card p-4 bg-emerald-50 border-emerald-100 flex items-center gap-3">
          <div className="w-10 h-10 bg-white rounded-full flex items-center justify-center shadow-sm">
            <Activity size={17} className="text-emerald-600" />
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-gray-500">
              Successful AI Requests
            </p>
            <p className="adm-display text-2xl font-black text-gray-900 leading-none mt-1">
              {formatNumber(totalRequestsAll)}
            </p>
          </div>
        </div>

        <div className="adm-card p-4 bg-amber-50 border-amber-200 flex items-center gap-3">
          <div className="w-10 h-10 bg-white rounded-full flex items-center justify-center shadow-sm">
            <ArrowLeftRight size={17} className="text-amber-600" />
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-gray-500">
              Auto-Failovers Triggered
            </p>
            <p className="adm-display text-2xl font-black text-gray-900 leading-none mt-1">
              {formatNumber(status?.totalFailovers ?? 0)}
            </p>
          </div>
        </div>
      </div>

      {notice && (
        <div
          className={`px-4 py-3 text-xs font-medium border rounded flex items-center gap-2 ${
            notice.type === "ok"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-red-50 border-red-200 text-red-700"
          }`}
        >
          {notice.type === "ok" ? (
            <CheckCircle2 size={14} className="shrink-0" />
          ) : (
            <AlertTriangle size={14} className="shrink-0" />
          )}
          <span className="break-words">{notice.text}</span>
        </div>
      )}

      {/* ── Primary & Backup Slot Cards ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {(status?.slots || []).map((slot: GroqSlotStatus) => {
          const countdown = formatCountdown(slot.resetAt, nowMs);
          const tokenPct =
            slot.limitTokens && slot.remainingTokens !== null
              ? Math.max(
                  0,
                  Math.min(
                    100,
                    Math.round((slot.remainingTokens / slot.limitTokens) * 100)
                  )
                )
              : null;
          const modelEntries = Object.entries(slot.modelUsage || {});

          return (
            <div
              key={slot.slot}
              className={`adm-card p-5 space-y-4 ${
                slot.isActive
                  ? "border-t-4 border-t-emerald-500 ring-1 ring-emerald-200"
                  : "border-t-4 border-t-gray-300"
              }`}
            >
              {/* Header */}
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="adm-display text-lg font-bold text-gray-900 capitalize">
                      {slot.slot} Key
                    </h3>
                    {slot.isActive ? (
                      <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-emerald-600 text-white rounded">
                        Active
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-gray-100 text-gray-600 border border-gray-200 rounded">
                        Standby
                      </span>
                    )}
                    {!slot.configured && (
                      <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-red-50 text-red-700 border border-red-200 rounded">
                        Missing in .env
                      </span>
                    )}
                  </div>
                  <p className="text-xs font-mono text-gray-500 mt-1">
                    {slot.maskedKey}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleTest(slot.slot)}
                    disabled={!slot.configured || testingSlot === slot.slot}
                    className="adm-btn-ghost inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    {testingSlot === slot.slot ? (
                      <Loader2 size={12} className="animate-spin" />
                    ) : (
                      <Activity size={12} />
                    )}
                    Test
                  </button>
                  {!slot.isActive && slot.configured && (
                    <button
                      type="button"
                      onClick={() => void handleSwap(slot.slot)}
                      disabled={swapping}
                      className="adm-btn-red cursor-pointer disabled:opacity-50"
                    >
                      Use Key
                    </button>
                  )}
                </div>
              </div>

              {/* Token usage stats */}
              <div className="grid grid-cols-3 gap-2">
                <div className="bg-[#faf9f7] border border-gray-200 p-2.5 rounded">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                    Total Tokens
                  </p>
                  <p className="text-base font-black text-gray-900 mt-0.5">
                    {formatNumber(slot.totalTokens)}
                  </p>
                </div>
                <div className="bg-[#faf9f7] border border-gray-200 p-2.5 rounded">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                    Prompt / Out
                  </p>
                  <p className="text-xs font-bold text-gray-800 mt-1">
                    {formatNumber(slot.promptTokens)} / {formatNumber(slot.completionTokens)}
                  </p>
                </div>
                <div className="bg-[#faf9f7] border border-gray-200 p-2.5 rounded">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                    429 Hits
                  </p>
                  <p
                    className={`text-base font-black mt-0.5 ${
                      slot.rateLimitHits > 0 ? "text-amber-600" : "text-gray-900"
                    }`}
                  >
                    {slot.rateLimitHits}
                  </p>
                </div>
              </div>

              {/* Live Rate-Limit Quota Bar */}
              <div className="bg-white border border-gray-200 p-3 rounded space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-gray-700">
                    Remaining Tokens (Live Header)
                  </span>
                  <span className="font-mono text-gray-600">
                    {slot.remainingTokens !== null && slot.limitTokens !== null
                      ? `${formatNumber(slot.remainingTokens)} / ${formatNumber(slot.limitTokens)}`
                      : "Click Test or run AI"}
                  </span>
                </div>
                {tokenPct !== null && (
                  <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-all ${
                        tokenPct < 15
                          ? "bg-red-500"
                          : tokenPct < 40
                            ? "bg-amber-500"
                            : "bg-emerald-500"
                      }`}
                      style={{ width: `${tokenPct}%` }}
                    />
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-gray-500 pt-1">
                  <span className="inline-flex items-center gap-1">
                    <Clock size={12} className="text-red-500" />
                    {countdown
                      ? `${countdown}${slot.resetTokensRaw ? ` (${slot.resetTokensRaw})` : ""}`
                      : slot.resetTokensRaw
                        ? `Reset window: ${slot.resetTokensRaw}`
                        : "Reset time not reported yet"}
                  </span>
                  <span>
                    Req: {formatNumber(slot.remainingRequests)} /{" "}
                    {formatNumber(slot.limitRequests)}
                  </span>
                </div>
              </div>

              {/* Last used / error */}
              <div className="text-[11px] text-gray-500 space-y-1">
                <p>
                  Last used: <strong className="text-gray-700">{formatDateTime(slot.lastUsedAt)}</strong>
                  {slot.lastModel ? ` · Model: ${slot.lastModel}` : ""}
                  {slot.lastStatusCode ? ` · HTTP ${slot.lastStatusCode}` : ""}
                </p>
                {slot.lastError && (
                  <div className="px-2.5 py-2 bg-amber-50 border border-amber-200 text-amber-800 rounded break-words">
                    <strong className="block text-[10px] uppercase tracking-wider mb-0.5">
                      Last Error
                    </strong>
                    {slot.lastError}
                  </div>
                )}
              </div>

              {/* Per-model breakdown */}
              {modelEntries.length > 0 && (
                <div className="border-t border-gray-100 pt-3 space-y-2">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                    Usage by Model
                  </p>
                  <div className="space-y-1.5">
                    {modelEntries.map(([modelName, entry]) => (
                      <div
                        key={modelName}
                        className="flex flex-wrap items-center justify-between gap-2 text-[11px] bg-gray-50 border border-gray-200 px-2.5 py-1.5 rounded"
                      >
                        <span className="font-mono font-semibold text-gray-800">
                          {modelName}
                        </span>
                        <span className="text-gray-600">
                          {entry.requests} req · {formatNumber(entry.totalTokens)} tok
                          {entry.rateLimitHits > 0
                            ? ` · ${entry.rateLimitHits}× 429`
                            : ""}
                          {entry.resetTokensRaw
                            ? ` · reset ${entry.resetTokensRaw}`
                            : ""}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <p className="text-[11px] text-gray-400">
        When the active key hits a rate limit (HTTP 429) or auth error (401/403), InotaVault automatically fails over to the standby key for PDF autofill, recommendations, and Sarah AI. Full API keys are never exposed in the browser — they are read securely from <code>GROQ_API_KEY</code> and <code>GROQ_BACKUP_API_KEY</code> in your server environment.
      </p>
    </div>
  );
}
