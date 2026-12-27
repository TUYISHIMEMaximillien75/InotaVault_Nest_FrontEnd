import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  Sparkles,
  X,
  Send,
  Loader2,
  RotateCcw,
  MessageCircle,
  Eye,
  EyeOff,
  Music,
  BookOpen,
  ArrowUpRight,
} from "lucide-react";
import {
  askSarah,
  type SarahChatHistoryItem,
  type SarahLink,
} from "../api/sarah.api";
import { collectSanitizedPageContext } from "../utils/sarahContext";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  confidence?: number;
  isLowConfidence?: boolean;
  followUps?: string[];
  links?: SarahLink[];
  timestamp: string;
}

const STORAGE_KEY = "sarah_ai_chat_history";
const SESSION_KEY = "sarah_ai_session_id";

const STARTER_PROMPTS = [
  "Show me 5 popular GUTURA songs",
  "Do you have Aravutse Umwana Yezu?",
  "How do I upload a song with AI autofill?",
  "How do I build a Holy Mass repertoire?",
];

const WELCOME_MESSAGE: ChatMessage = {
  id: "welcome",
  role: "assistant",
  content:
    "Hi! I'm **Sarah AI**, your InotaVault assistant. Ask me anything about browsing music sheets, AI PDF autofill, YouTube matches, liturgical categories, building repertoires, or managing your account!",
  timestamp: new Date().toISOString(),
};

function getSessionId(): string {
  try {
    let id = sessionStorage.getItem(SESSION_KEY);
    if (!id) {
      id =
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `sarah-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      sessionStorage.setItem(SESSION_KEY, id);
    }
    return id;
  } catch {
    return `sarah-${Date.now()}`;
  }
}

/** Lightweight safe inline formatter for **bold** and `code` segments. */
function renderInline(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={i} className="font-semibold text-gray-900">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("`") && part.endsWith("`")) {
      return (
        <code
          key={i}
          className="px-1 py-0.5 bg-red-50 text-red-700 text-[11px] font-mono rounded"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <span key={i}>{part}</span>;
  });
}

function MessageText({ text }: { text: string }) {
  const lines = text.split("\n");
  return (
    <div className="space-y-1.5 leading-relaxed">
      {lines.map((line, i) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={i} className="h-1" />;
        if (/^[-*•]\s+/.test(trimmed)) {
          return (
            <div key={i} className="flex gap-2 items-start">
              <span className="text-red-500 font-bold leading-5 shrink-0">•</span>
              <span>{renderInline(trimmed.replace(/^[-*•]\s+/, ""))}</span>
            </div>
          );
        }
        return <p key={i}>{renderInline(line)}</p>;
      })}
    </div>
  );
}

export default function SarahAiWidget() {
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [sharePageContext, setSharePageContext] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    try {
      const saved = sessionStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return [WELCOME_MESSAGE];
  });

  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const sessionIdRef = useRef<string>(getSessionId());

  useEffect(() => {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-40)));
    } catch {
      // ignore storage quota errors
    }
  }, [messages]);

  useEffect(() => {
    if (open) {
      setTimeout(() => endRef.current?.scrollIntoView({ behavior: "smooth" }), 80);
      setTimeout(() => inputRef.current?.focus(), 140);
    }
  }, [open, messages.length, loading]);

  const sendQuestion = async (rawQuestion: string) => {
    const question = rawQuestion.trim();
    if (!question || loading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      content: question,
      timestamp: new Date().toISOString(),
    };

    const historyForApi: SarahChatHistoryItem[] = messages
      .filter((m) => m.id !== "welcome")
      .slice(-6)
      .map((m) => ({ role: m.role, content: m.content }));

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    try {
      const pageContext = sharePageContext
        ? collectSanitizedPageContext(location.pathname)
        : undefined;

      const res = await askSarah({
        question,
        sessionId: sessionIdRef.current,
        pagePath: location.pathname,
        history: historyForApi,
        ...(pageContext ? { pageContext } : {}),
      });

      const data = res.data;
      const assistantMsg: ChatMessage = {
        id: data.logId || `a-${Date.now()}`,
        role: "assistant",
        content: data.answer,
        confidence: data.confidence,
        isLowConfidence: data.isLowConfidence,
        followUps: Array.isArray(data.suggestedFollowUps)
          ? data.suggestedFollowUps
          : [],
        links: Array.isArray(data.links) ? data.links : [],
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: "assistant",
          content:
            "Sorry, I couldn't connect to InotaVault right now. Please try asking again in a moment.",
          confidence: 0,
          isLowConfidence: true,
          timestamp: new Date().toISOString(),
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const resetChat = () => {
    setMessages([{ ...WELCOME_MESSAGE, timestamp: new Date().toISOString() }]);
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  };

  const showStarters = messages.length === 1 && !loading;

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700;900&family=DM+Sans:wght@400;500;600;700&display=swap');
        .sarah-display { font-family: 'Playfair Display', serif; }
        .sarah-body    { font-family: 'DM Sans', sans-serif; }
        @keyframes sarahPopIn {
          from { opacity: 0; transform: translateY(16px) scale(.96); }
          to   { opacity: 1; transform: translateY(0) scale(1); }
        }
        .sarah-pop { animation: sarahPopIn .24s cubic-bezier(.22,1,.36,1) both; }
      `}</style>

      {/* ── Floating trigger button ── */}
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open Sarah AI assistant"
          className="sarah-body fixed bottom-5 right-5 z-[9990] flex items-center gap-2.5 pl-3.5 pr-4 py-3 bg-gray-950 text-white border border-red-600/40 shadow-[0_12px_36px_rgba(0,0,0,.28)] hover:bg-red-600 transition-all duration-200 cursor-pointer group rounded-full"
        >
          <span className="relative flex h-7 w-7 items-center justify-center rounded-full bg-red-600 group-hover:bg-white transition-colors">
            <Sparkles
              size={15}
              className="text-white group-hover:text-red-600 transition-colors"
            />
            <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-400 border-2 border-gray-950 group-hover:border-red-600" />
          </span>
          <span className="text-xs font-bold uppercase tracking-[.12em]">
            Sarah AI
          </span>
        </button>
      )}

      {/* ── Chat Panel ── */}
      {open && (
        <div
          role="dialog"
          aria-label="Sarah AI Chat"
          className="sarah-body sarah-pop fixed bottom-4 right-4 z-[9995] w-[calc(100vw-2rem)] sm:w-[400px] h-[min(600px,calc(100vh-2rem))] bg-[#f8f5f0] border border-gray-200 shadow-[0_24px_70px_rgba(0,0,0,.26)] flex flex-col overflow-hidden"
        >
          {/* Red accent bar */}
          <div className="h-[3px] bg-red-600 shrink-0" />

          {/* Header */}
          <div className="px-4 py-3 bg-gray-950 text-white flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-full bg-red-600 flex items-center justify-center shrink-0">
                <Sparkles size={17} className="text-white" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <p className="sarah-display text-base font-bold leading-none">
                    Sarah AI
                  </p>
                  <span className="w-2 h-2 rounded-full bg-emerald-400" />
                </div>
                <p className="text-[10px] text-gray-400 uppercase tracking-[.16em] mt-1 truncate">
                  InotaVault Guide · Always Here
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={resetChat}
                title="New conversation"
                className="p-1.5 text-gray-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <RotateCcw size={14} />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close Sarah AI"
                className="p-1.5 text-gray-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3.5">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  msg.role === "user" ? "items-end" : "items-start"
                }`}
              >
                <div
                  className={`max-w-[88%] px-3.5 py-2.5 text-[13px] border ${
                    msg.role === "user"
                      ? "bg-red-600 text-white border-red-600"
                      : "bg-white text-gray-800 border-gray-200 shadow-sm"
                  }`}
                >
                  {msg.role === "user" ? (
                    <p className="whitespace-pre-wrap leading-relaxed">
                      {msg.content}
                    </p>
                  ) : (
                    <MessageText text={msg.content} />
                  )}
                </div>

                {msg.role === "assistant" &&
                  msg.links &&
                  msg.links.length > 0 && (
                    <div className="mt-2 w-full max-w-[92%] space-y-1.5">
                      {msg.links.map((link) => (
                        <Link
                          key={link.url}
                          to={link.url}
                          onClick={() => {
                            if (window.innerWidth < 640) setOpen(false);
                          }}
                          className="flex items-center justify-between gap-2 px-3 py-2 bg-white border border-gray-200 hover:border-red-400 hover:bg-red-50/40 transition-colors group"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="w-6 h-6 bg-red-50 border border-red-100 flex items-center justify-center shrink-0 text-red-600">
                              {link.type === "repertoire" ? (
                                <BookOpen size={12} />
                              ) : (
                                <Music size={12} />
                              )}
                            </span>
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-gray-900 group-hover:text-red-700 truncate">
                                {link.label}
                              </p>
                              <p className="text-[10px] text-gray-500 truncate">
                                {link.meta}
                              </p>
                            </div>
                          </div>
                          <ArrowUpRight
                            size={13}
                            className="text-gray-400 group-hover:text-red-600 shrink-0"
                          />
                        </Link>
                      ))}
                    </div>
                  )}

                {msg.role === "assistant" &&
                  msg.followUps &&
                  msg.followUps.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5 max-w-[92%]">
                      {msg.followUps.map((f, idx) => (
                        <button
                          key={idx}
                          type="button"
                          disabled={loading}
                          onClick={() => void sendQuestion(f)}
                          className="text-left text-[11px] px-2.5 py-1 bg-white border border-gray-200 text-gray-600 hover:border-red-400 hover:text-red-700 transition-colors cursor-pointer disabled:opacity-50"
                        >
                          {f}
                        </button>
                      ))}
                    </div>
                  )}
              </div>
            ))}

            {/* Starter prompts */}
            {showStarters && (
              <div className="pt-1 space-y-2">
                <p className="text-[10px] font-bold uppercase tracking-[.16em] text-gray-400 flex items-center gap-1.5">
                  <MessageCircle size={11} /> Quick questions
                </p>
                <div className="flex flex-col gap-1.5">
                  {STARTER_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void sendQuestion(prompt)}
                      className="text-left px-3 py-2 bg-white border border-gray-200 text-xs font-medium text-gray-700 hover:border-red-400 hover:bg-red-50/40 hover:text-red-700 transition-colors cursor-pointer"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Typing indicator */}
            {loading && (
              <div className="flex items-start">
                <div className="px-3.5 py-2.5 bg-white border border-gray-200 shadow-sm flex items-center gap-2 text-xs text-gray-500">
                  <Loader2 size={13} className="animate-spin text-red-600" />
                  <span>Sarah is thinking…</span>
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>

          {/* Opt-in Page Context Bar */}
          <div className="px-3 py-1.5 bg-[#f3efe8] border-t border-gray-200 flex items-center justify-between gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSharePageContext((v) => !v)}
              className={`inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider px-2 py-1 border transition-colors cursor-pointer ${
                sharePageContext
                  ? "bg-emerald-50 text-emerald-800 border-emerald-300"
                  : "bg-white text-gray-500 border-gray-200 hover:border-gray-300"
              }`}
              title="When enabled, Sarah can see the current page title, open song ID, empty required upload fields, and any visible error message (never passwords or tokens)."
            >
              {sharePageContext ? <Eye size={11} /> : <EyeOff size={11} />}
              {sharePageContext ? "Sharing page errors & details" : "Share page details"}
            </button>
            <span className="text-[10px] text-gray-400 truncate max-w-[140px] font-mono">
              {location.pathname}
            </span>
          </div>

          {/* Input composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendQuestion(input);
            }}
            className="p-3 bg-white border-t border-gray-200 flex items-end gap-2 shrink-0"
          >
            <textarea
              ref={inputRef}
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void sendQuestion(input);
                }
              }}
              placeholder="Ask Sarah anything about InotaVault…"
              className="flex-1 resize-none px-3 py-2 bg-[#faf9f7] border border-gray-200 text-xs text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-red-500 max-h-24"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="Send message"
              className="p-2.5 bg-red-600 text-white hover:bg-red-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer shrink-0"
            >
              <Send size={14} />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
