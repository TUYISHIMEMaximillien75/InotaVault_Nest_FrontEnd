import { useEffect, useState } from "react";
import {
  Sparkles,
  BookOpen,
  AlertTriangle,
  MessageSquare,
  Plus,
  Pencil,
  Trash2,
  CheckCircle2,
  Search,
  Save,
  X,
  Loader2,
  ToggleLeft,
  ToggleRight,
} from "lucide-react";
import {
  getSarahStats,
  getSarahKnowledge,
  createSarahKnowledge,
  updateSarahKnowledge,
  deleteSarahKnowledge,
  getSarahLogs,
  resolveSarahLog,
  deleteSarahLog,
  type SarahAdminStats,
  type SarahChatLog,
  type SarahKnowledgeEntry,
} from "../api/sarah.api";

type SubTab = "low-confidence" | "all-logs" | "knowledge";

const KNOWLEDGE_CATEGORIES = [
  "Overview",
  "Roles & Access",
  "Navigation",
  "Library",
  "Songs",
  "Upload & AI",
  "Categories",
  "Dashboard",
  "Repertoires",
  "Account",
  "Admin",
  "Support",
  "FAQ",
  "General",
];

const fmtDateTime = (iso: string) => {
  try {
    return new Date(iso).toLocaleString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
};

export default function SarahAiAdminPanel() {
  const [subTab, setSubTab] = useState<SubTab>("low-confidence");
  const [stats, setStats] = useState<SarahAdminStats | null>(null);
  const [knowledge, setKnowledge] = useState<SarahKnowledgeEntry[]>([]);
  const [logs, setLogs] = useState<SarahChatLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [error, setError] = useState("");

  // Add / Edit Knowledge modal state
  const [showEditor, setShowEditor] = useState(false);
  const [editingEntry, setEditingEntry] = useState<SarahKnowledgeEntry | null>(null);
  const [sourceLogId, setSourceLogId] = useState<string | null>(null);
  const [kTitle, setKTitle] = useState("");
  const [kCategory, setKCategory] = useState("FAQ");
  const [kContent, setKContent] = useState("");
  const [kActive, setKActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadStats = async () => {
    try {
      const res = await getSarahStats();
      setStats(res.data);
    } catch {
      // ignore
    }
  };

  const loadKnowledge = async () => {
    try {
      const res = await getSarahKnowledge();
      setKnowledge(res.data);
    } catch {
      setError("Failed to load Sarah AI knowledge base.");
    }
  };

  const loadLogs = async (tab: SubTab, search: string) => {
    try {
      const filter = tab === "low-confidence" ? "low-confidence" : "all";
      const res = await getSarahLogs({
        filter,
        search: search.trim() || undefined,
        limit: 120,
      });
      setLogs(res.data);
    } catch {
      setError("Failed to load Sarah AI conversation logs.");
    }
  };

  useEffect(() => {
    setLoading(true);
    setError("");
    Promise.all([
      loadStats(),
      subTab === "knowledge" ? loadKnowledge() : loadLogs(subTab, searchQuery),
    ]).finally(() => setLoading(false));
  }, [subTab]);

  useEffect(() => {
    if (subTab === "knowledge") return;
    const t = setTimeout(() => {
      void loadLogs(subTab, searchQuery);
    }, 300);
    return () => clearTimeout(t);
  }, [searchQuery]);

  const openNewKnowledge = (prefill?: {
    title?: string;
    category?: string;
    content?: string;
    logId?: string;
  }) => {
    setEditingEntry(null);
    setSourceLogId(prefill?.logId || null);
    setKTitle(prefill?.title || "");
    setKCategory(prefill?.category || "FAQ");
    setKContent(prefill?.content || "");
    setKActive(true);
    setShowEditor(true);
  };

  const openEditKnowledge = (entry: SarahKnowledgeEntry) => {
    setEditingEntry(entry);
    setSourceLogId(null);
    setKTitle(entry.title);
    setKCategory(entry.category || "General");
    setKContent(entry.content);
    setKActive(entry.isActive);
    setShowEditor(true);
  };

  const handleSaveKnowledge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!kTitle.trim() || !kContent.trim()) return;
    setSaving(true);
    setError("");
    try {
      if (editingEntry) {
        const res = await updateSarahKnowledge(editingEntry.id, {
          title: kTitle.trim(),
          category: kCategory.trim() || "General",
          content: kContent.trim(),
          isActive: kActive,
        });
        setKnowledge((prev) =>
          prev.map((k) => (k.id === editingEntry.id ? res.data : k))
        );
      } else {
        const res = await createSarahKnowledge({
          title: kTitle.trim(),
          category: kCategory.trim() || "General",
          content: kContent.trim(),
          isActive: kActive,
          sourceLogId: sourceLogId || undefined,
        });
        setKnowledge((prev) => [res.data, ...prev]);
        if (sourceLogId) {
          setLogs((prev) =>
            prev.map((l) =>
              l.id === sourceLogId
                ? {
                    ...l,
                    resolved: true,
                    resolvedNote: `Taught Sarah via knowledge: "${res.data.title}"`,
                  }
                : l
            )
          );
        }
      }
      setShowEditor(false);
      await loadStats();
    } catch {
      setError("Could not save knowledge entry. Please check your input and try again.");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (entry: SarahKnowledgeEntry) => {
    try {
      const res = await updateSarahKnowledge(entry.id, {
        isActive: !entry.isActive,
      });
      setKnowledge((prev) =>
        prev.map((k) => (k.id === entry.id ? res.data : k))
      );
      await loadStats();
    } catch {
      setError("Failed to toggle knowledge status.");
    }
  };

  const handleDeleteKnowledge = async (id: string) => {
    if (!window.confirm("Delete this knowledge entry from Sarah AI?")) return;
    try {
      await deleteSarahKnowledge(id);
      setKnowledge((prev) => prev.filter((k) => k.id !== id));
      await loadStats();
    } catch {
      setError("Failed to delete knowledge entry.");
    }
  };

  const handleResolveToggle = async (log: SarahChatLog) => {
    try {
      const res = await resolveSarahLog(log.id, {
        resolved: !log.resolved,
      });
      setLogs((prev) => prev.map((l) => (l.id === log.id ? res.data : l)));
      await loadStats();
    } catch {
      setError("Failed to update review status.");
    }
  };

  const handleDeleteLog = async (id: string) => {
    if (!window.confirm("Delete this chat log entry?")) return;
    try {
      await deleteSarahLog(id);
      setLogs((prev) => prev.filter((l) => l.id !== id));
      await loadStats();
    } catch {
      setError("Failed to delete chat log.");
    }
  };

  const inp =
    "w-full bg-white border border-gray-200 text-gray-800 text-sm px-3 py-2 rounded focus:outline-none focus:border-red-500 transition-colors";

  return (
    <div className="adm-fade space-y-6">
      {/* ── KPI Strip ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          {
            label: "Total Questions",
            value: stats?.totalQuestions ?? "—",
            icon: MessageSquare,
            color: "text-blue-600",
            bg: "bg-blue-50 border-blue-100",
          },
          {
            label: "Needs Review",
            value: stats?.unresolvedLowConfidence ?? "—",
            icon: AlertTriangle,
            color: "text-amber-600",
            bg: "bg-amber-50 border-amber-200",
          },
          {
            label: "Avg Confidence",
            value:
              stats && stats.totalQuestions > 0
                ? `${Math.round(stats.avgConfidence * 100)}%`
                : "—",
            icon: Sparkles,
            color: "text-red-600",
            bg: "bg-red-50 border-red-100",
          },
          {
            label: "Active Knowledge",
            value: stats
              ? `${stats.activeKnowledge}/${stats.totalKnowledge}`
              : "—",
            icon: BookOpen,
            color: "text-emerald-600",
            bg: "bg-emerald-50 border-emerald-100",
          },
        ].map(({ label, value, icon: Icon, color, bg }) => (
          <div
            key={label}
            className={`adm-card p-4 border ${bg} flex items-center gap-3`}
          >
            <div className="w-10 h-10 bg-white rounded-full flex items-center justify-center shadow-sm shrink-0">
              <Icon size={17} className={color} />
            </div>
            <div className="min-w-0">
              <p className="text-gray-500 text-[10px] uppercase tracking-[.14em] font-bold truncate">
                {label}
              </p>
              <p className="adm-display text-2xl font-black text-gray-900 leading-none mt-1">
                {value}
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* ── Sub-tabs + Add Knowledge CTA ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-200 pb-3">
        <div className="flex items-center gap-2 overflow-x-auto">
          <button
            type="button"
            onClick={() => setSubTab("low-confidence")}
            className={`px-3.5 py-2 text-xs font-bold uppercase tracking-wider border transition-colors whitespace-nowrap cursor-pointer inline-flex items-center gap-1.5 ${
              subTab === "low-confidence"
                ? "bg-amber-500 text-white border-amber-500"
                : "bg-white text-gray-600 border-gray-200 hover:border-amber-400"
            }`}
          >
            <AlertTriangle size={13} />
            Low Confidence
            {(stats?.unresolvedLowConfidence ?? 0) > 0 && (
              <span
                className={`px-1.5 py-0.5 text-[10px] rounded-full ${
                  subTab === "low-confidence"
                    ? "bg-white text-amber-700"
                    : "bg-amber-100 text-amber-800"
                }`}
              >
                {stats?.unresolvedLowConfidence}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setSubTab("all-logs")}
            className={`px-3.5 py-2 text-xs font-bold uppercase tracking-wider border transition-colors whitespace-nowrap cursor-pointer inline-flex items-center gap-1.5 ${
              subTab === "all-logs"
                ? "bg-gray-950 text-white border-gray-950"
                : "bg-white text-gray-600 border-gray-200 hover:border-gray-400"
            }`}
          >
            <MessageSquare size={13} />
            All Questions
          </button>

          <button
            type="button"
            onClick={() => setSubTab("knowledge")}
            className={`px-3.5 py-2 text-xs font-bold uppercase tracking-wider border transition-colors whitespace-nowrap cursor-pointer inline-flex items-center gap-1.5 ${
              subTab === "knowledge"
                ? "bg-red-600 text-white border-red-600"
                : "bg-white text-gray-600 border-gray-200 hover:border-red-400"
            }`}
          >
            <BookOpen size={13} />
            Knowledge Base
          </button>
        </div>

        <button
          type="button"
          onClick={() => openNewKnowledge()}
          className="adm-btn-red inline-flex items-center justify-center gap-1.5 px-4 py-2 cursor-pointer shrink-0"
        >
          <Plus size={14} /> Add Knowledge
        </button>
      </div>

      {error && (
        <div className="px-4 py-2.5 bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
          {error}
        </div>
      )}

      {/* Search bar for log views */}
      {subTab !== "knowledge" && (
        <div className="relative max-w-md">
          <Search
            size={14}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search questions, answers, or users…"
            className={`${inp} pl-9`}
          />
        </div>
      )}

      {/* ── Content ── */}
      {loading ? (
        <div className="py-12 flex items-center justify-center gap-2 text-sm text-gray-500">
          <Loader2 size={16} className="animate-spin text-red-600" />
          Loading Sarah AI data…
        </div>
      ) : subTab === "knowledge" ? (
        <div className="space-y-3">
          {knowledge.length === 0 ? (
            <div className="adm-card p-8 text-center text-sm text-gray-500">
              No knowledge entries yet. Click <strong>Add Knowledge</strong> to teach Sarah AI!
            </div>
          ) : (
            knowledge.map((entry) => (
              <div
                key={entry.id}
                className={`adm-card p-4 transition-opacity ${
                  entry.isActive ? "" : "opacity-60 bg-gray-50"
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-bold text-gray-900 text-sm">
                        {entry.title}
                      </h3>
                      <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-red-50 text-red-700 border border-red-100 rounded">
                        {entry.category}
                      </span>
                      <span
                        className={`px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded ${
                          entry.isSystem
                            ? "bg-gray-100 text-gray-600 border border-gray-200"
                            : "bg-indigo-50 text-indigo-700 border border-indigo-200"
                        }`}
                      >
                        {entry.isSystem ? "System" : "Custom"}
                      </span>
                      {!entry.isActive && (
                        <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-amber-100 text-amber-800 rounded">
                          Disabled
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-gray-600 leading-relaxed whitespace-pre-wrap">
                      {entry.content}
                    </p>
                    <p className="text-[11px] text-gray-400">
                      Added by {entry.createdBy || "Admin"} · Updated{" "}
                      {fmtDateTime(entry.updatedAt)}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleToggleActive(entry)}
                      title={entry.isActive ? "Disable entry" : "Enable entry"}
                      className="p-1.5 text-gray-500 hover:text-emerald-600 border border-gray-200 rounded bg-white cursor-pointer"
                    >
                      {entry.isActive ? (
                        <ToggleRight size={17} className="text-emerald-600" />
                      ) : (
                        <ToggleLeft size={17} className="text-gray-400" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditKnowledge(entry)}
                      title="Edit"
                      className="p-1.5 text-gray-500 hover:text-gray-900 border border-gray-200 rounded bg-white cursor-pointer"
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteKnowledge(entry.id)}
                      title="Delete"
                      className="p-1.5 text-gray-500 hover:text-red-600 border border-gray-200 rounded bg-white cursor-pointer"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {logs.length === 0 ? (
            <div className="adm-card p-10 text-center text-sm text-gray-500">
              {subTab === "low-confidence"
                ? "Great news! No low-confidence questions need review right now."
                : "No conversations with Sarah AI logged yet."}
            </div>
          ) : (
            logs.map((log) => {
              const pct = Math.round((log.confidence || 0) * 100);
              const badgeColor =
                pct >= 80
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                  : pct >= 65
                    ? "bg-blue-50 text-blue-700 border-blue-200"
                    : "bg-amber-50 text-amber-800 border-amber-300";

              return (
                <div
                  key={log.id}
                  className={`adm-card p-4 space-y-3 ${
                    log.isLowConfidence && !log.resolved
                      ? "border-l-4 border-l-amber-500"
                      : log.resolved
                        ? "border-l-4 border-l-emerald-500"
                        : ""
                  }`}
                >
                  {/* Header row */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-bold text-gray-800">
                        {log.userName || "Guest User"}
                      </span>
                      {log.userEmail && (
                        <span className="text-gray-400">({log.userEmail})</span>
                      )}
                      <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-gray-100 text-gray-600 rounded">
                        {log.userRole || "GUEST"}
                      </span>
                      {log.pagePath && (
                        <span className="text-[10px] font-mono text-gray-500 bg-gray-50 px-1.5 py-0.5 border border-gray-200 rounded">
                          {log.pagePath}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider border rounded ${badgeColor}`}
                      >
                        {pct}% confidence
                      </span>
                      {log.resolved && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200 rounded">
                          <CheckCircle2 size={11} /> Resolved
                        </span>
                      )}
                      <span className="text-[11px] text-gray-400">
                        {fmtDateTime(log.createdAt)}
                      </span>
                    </div>
                  </div>

                  {/* Q & A */}
                  <div className="space-y-2">
                    <div className="bg-[#faf9f7] border border-gray-200 px-3.5 py-2 rounded">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-0.5">
                        User Asked
                      </p>
                      <p className="text-sm font-semibold text-gray-900">
                        {log.question}
                      </p>
                    </div>
                    <div className="bg-white border border-gray-100 px-3.5 py-2 rounded">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-red-500 mb-0.5">
                        Sarah Answered ({log.poweredBy})
                      </p>
                      <p className="text-xs text-gray-700 whitespace-pre-wrap leading-relaxed">
                        {log.answer}
                      </p>
                    </div>
                  </div>

                  {log.lowConfidenceReason && (
                    <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded flex items-center gap-1.5">
                      <AlertTriangle size={12} className="shrink-0" />
                      <span>{log.lowConfidenceReason}</span>
                    </p>
                  )}

                  {log.resolvedNote && (
                    <p className="text-[11px] text-emerald-700">
                      ✓ {log.resolvedNote}
                    </p>
                  )}

                  {/* Actions */}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        openNewKnowledge({
                          title: log.question.slice(0, 120),
                          category: "FAQ",
                          content: `Question: ${log.question}\nAnswer: `,
                          logId: log.id,
                        })
                      }
                      className="adm-btn-red inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Sparkles size={12} /> Teach Sarah
                    </button>

                    <button
                      type="button"
                      onClick={() => handleResolveToggle(log)}
                      className="adm-btn-ghost inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <CheckCircle2 size={12} />
                      {log.resolved ? "Reopen" : "Mark Resolved"}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDeleteLog(log.id)}
                      className="ml-auto p-1.5 text-gray-400 hover:text-red-600 cursor-pointer"
                      title="Delete log"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* ── Knowledge Editor Modal ── */}
      {showEditor && (
        <div className="fixed inset-0 z-[9998] bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-gray-200 shadow-2xl w-full max-w-xl rounded-lg overflow-hidden">
            <div className="h-[3px] bg-red-600" />
            <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles size={16} className="text-red-600" />
                <h3 className="adm-display text-lg font-bold text-gray-900">
                  {editingEntry ? "Edit Knowledge Entry" : "Teach Sarah AI"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowEditor(false)}
                className="text-gray-400 hover:text-gray-700 cursor-pointer"
              >
                <X size={17} />
              </button>
            </div>

            <form onSubmit={handleSaveKnowledge} className="p-5 space-y-4">
              {sourceLogId && (
                <div className="px-3 py-2 bg-amber-50 border border-amber-200 text-xs text-amber-800 rounded">
                  Saving this knowledge entry will automatically mark the linked low-confidence question as resolved.
                </div>
              )}

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-500 mb-1">
                  Topic / Title *
                </label>
                <input
                  required
                  value={kTitle}
                  onChange={(e) => setKTitle(e.target.value)}
                  placeholder="e.g. How to reset a password"
                  className={inp}
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-500 mb-1">
                    Category
                  </label>
                  <select
                    value={kCategory}
                    onChange={(e) => setKCategory(e.target.value)}
                    className={inp}
                  >
                    {KNOWLEDGE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-end pb-1">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-gray-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={kActive}
                      onChange={(e) => setKActive(e.target.checked)}
                      className="accent-red-600 w-4 h-4"
                    />
                    Active (Sarah uses this immediately)
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-500 mb-1">
                  Knowledge Content *
                </label>
                <textarea
                  required
                  rows={6}
                  value={kContent}
                  onChange={(e) => setKContent(e.target.value)}
                  placeholder="Write clear, accurate instructions or answers that Sarah AI should know…"
                  className={inp}
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setShowEditor(false)}
                  className="adm-btn-ghost cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || !kTitle.trim() || !kContent.trim()}
                  className="adm-btn-red inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {saving ? (
                    <Loader2 size={13} className="animate-spin" />
                  ) : (
                    <Save size={13} />
                  )}
                  {saving ? "Saving…" : "Save Knowledge"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
