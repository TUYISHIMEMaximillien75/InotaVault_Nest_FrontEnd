import {
  uploadSong,
  getAllCategories,
  analyzeSongPdf,
  searchYouTubeVideos,
  getYouTubeVideoDescription,
  type PdfAnalysisResult,
  type YouTubeSearchResult,
} from "../api/song.api";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { isLoggedIn } from "../utils/auth";
import { useNavigate } from "react-router-dom";
import { getSongPath } from "../utils/songUrl";
import {
  FileMusic, Headphones, Film, ImageIcon, Link2,
  CalendarDays, Tag, Mic2, BookOpen, AlignLeft,
  Upload, AlertTriangle, CheckCircle2, Loader2, Plus, X,
  ArrowRight, Eye, EyeOff, RefreshCw, Sparkles, Check,
  ShieldCheck, ShieldAlert, ExternalLink, Copy,
  Play, RotateCcw, Search, Youtube,
} from "lucide-react";

/** Clean a PDF filename into a friendly song title (and optional artist hint). */
function parsePdfFilename(filename: string): { title: string; artist?: string } {
  const base = filename
    .replace(/\.pdf$/i, "")
    .replace(/\s*\(\d+\)\s*$/g, "")
    .replace(/[_]+/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim();

  const parts = base.split(/\s+-\s+/);
  if (parts.length >= 2) {
    return {
      title: parts[0].trim(),
      artist: parts.slice(1).join(" - ").trim(),
    };
  }
  return { title: base };
}

export default function UploadSong() {
  const navigate = useNavigate();
  const errorRef = useRef<HTMLDivElement>(null);
  const detailsRef = useRef<HTMLDivElement>(null);
  const pdfInputRef = useRef<HTMLInputElement>(null);
  const analysisReqId = useRef(0);
  const youtubeReqId = useRef(0);

  const [loading, setLoading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<PdfAnalysisResult | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [uploadedSong, setUploadedSong] = useState<{ id?: string; slug?: string | null; name: string } | null>(null);
  const [countdown, setCountdown] = useState(3);
  const [categories, setCategories] = useState<string[]>([]);
  const [isNewCategory, setIsNewCategory] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [autoFilledFields, setAutoFilledFields] = useState<string[]>([]);

  const [youtubeQuery, setYoutubeQuery] = useState("");
  const [youtubeResults, setYoutubeResults] = useState<YouTubeSearchResult[]>([]);
  const [youtubeLoading, setYoutubeLoading] = useState(false);
  const [youtubeSearched, setYoutubeSearched] = useState(false);
  const [youtubeError, setYoutubeError] = useState("");
  const [previewingVideo, setPreviewingVideo] = useState<YouTubeSearchResult | null>(null);
  const [replayKey, setReplayKey] = useState(0);
  const [descriptionSource, setDescriptionSource] = useState<"ai" | "youtube" | "none" | null>(null);

  const [form, setForm] = useState({
    name: "",
    album: "Unknown",
    artist: "",
    category: "",
    description: "",
    external_link: "",
    releaseDate: "",
  });

  const [files, setFiles] = useState<{
    pdf_sheet: File | null;
    audio_file: File | null;
    video_file: File | null;
    coverImage: File | null;
  }>({
    pdf_sheet: null,
    audio_file: null,
    video_file: null,
    coverImage: null,
  });

  const pdfPreviewUrl = useMemo(() => {
    if (!files.pdf_sheet) return null;
    return URL.createObjectURL(files.pdf_sheet);
  }, [files.pdf_sheet]);

  useEffect(() => {
    return () => {
      if (pdfPreviewUrl) URL.revokeObjectURL(pdfPreviewUrl);
    };
  }, [pdfPreviewUrl]);

  useEffect(() => {
    if (!isLoggedIn()) {
      navigate("/login", { replace: true });
      return;
    }
    getAllCategories()
      .then((res) => {
        const list: string[] = (res.data.categories || []).filter(
          (c: string) => c && c.toLowerCase() !== "all"
        );
        setCategories(list);
      })
      .catch((err) => console.error("Failed to fetch categories", err));
  }, [navigate]);

  useEffect(() => {
    if (error && errorRef.current) {
      errorRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [error]);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleFile = (key: keyof typeof files, file?: File) => {
    setFiles((prev) => ({ ...prev, [key]: file || null }));
  };

  const resetYouTubeState = () => {
    youtubeReqId.current++;
    setYoutubeQuery("");
    setYoutubeResults([]);
    setYoutubeLoading(false);
    setYoutubeSearched(false);
    setYoutubeError("");
    setPreviewingVideo(null);
  };

  const runYouTubeSearch = async (query: string, artistHint?: string) => {
    const trimmed = query.trim();
    if (!trimmed) return;

    const reqId = ++youtubeReqId.current;
    setYoutubeQuery(trimmed);
    setYoutubeLoading(true);
    setYoutubeError("");
    setYoutubeSearched(true);
    setPreviewingVideo(null);

    try {
      const res = await searchYouTubeVideos(trimmed, artistHint, 5);
      if (reqId !== youtubeReqId.current) return;
      setYoutubeResults(Array.isArray(res.data?.results) ? res.data.results : []);
    } catch {
      if (reqId !== youtubeReqId.current) return;
      setYoutubeResults([]);
      setYoutubeError("Could not reach YouTube search right now. You can retry or paste a link manually.");
    } finally {
      if (reqId === youtubeReqId.current) {
        setYoutubeLoading(false);
      }
    }
  };

  const isMissingDescription = (desc: string) => {
    const cleaned = (desc || "").trim();
    if (!cleaned) return true;
    return /^(no\s+description|none|n\/a|unknown|-)$/i.test(cleaned);
  };

  const handleSelectYouTubeVideo = async (video: YouTubeSearchResult) => {
    setForm((prev) => ({ ...prev, external_link: video.url }));
    setAutoFilledFields((prev) =>
      prev.includes("External Link") ? prev : [...prev, "External Link"]
    );

    // If AI couldn't describe the song (empty or "No description"), try fetching from the chosen video
    if (isMissingDescription(form.description)) {
      try {
        const res = await getYouTubeVideoDescription(video.videoId);
        const desc = (res.data?.description || video.descriptionSnippet || "").trim();
        if (desc) {
          setForm((prev) =>
            isMissingDescription(prev.description)
              ? { ...prev, description: desc }
              : prev
          );
          setDescriptionSource("youtube");
        }
      } catch {
        if (video.descriptionSnippet) {
          setForm((prev) =>
            isMissingDescription(prev.description)
              ? { ...prev, description: video.descriptionSnippet!.trim() }
              : prev
          );
          setDescriptionSource("youtube");
        }
      }
    }
  };

  const handlePlayOrReplayVideo = (video: YouTubeSearchResult) => {
    setPreviewingVideo(video);
    setReplayKey((k) => k + 1);
  };

  const handlePdfSelected = async (file?: File) => {
    setError("");
    if (!file) return;

    const isPdf =
      file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
    if (!isPdf) {
      setError("Please select a valid PDF document (.pdf) for the music sheet.");
      return;
    }

    const reqId = ++analysisReqId.current;
    setFiles((prev) => ({ ...prev, pdf_sheet: file }));
    setShowPreview(false);
    setAnalysis(null);
    setAutoFilledFields([]);
    resetYouTubeState();

    // Instant filename pre-fill so the user isn't waiting on an empty form
    const parsed = parsePdfFilename(file.name);
    setForm((prev) => ({
      ...prev,
      name: parsed.title || prev.name,
      artist: parsed.artist || prev.artist,
    }));

    setAnalyzing(true);
    try {
      const res = await analyzeSongPdf(file);
      if (reqId !== analysisReqId.current) return; // Ignore stale response if user replaced file

      const result = res.data;
      setAnalysis(result);

      if (result.isMusicNotation === false) {
        setAutoFilledFields([]);
        return;
      }

      const filled: string[] = [];
      const ext = result.extracted;
      const finalDescription = (ext.description || "").trim() || "No description";
      setDescriptionSource(result.descriptionSource || (ext.description ? "ai" : "none"));
      if (ext.name) filled.push("Song Name");
      if (ext.artist) filled.push("Artist");
      if (ext.album && ext.album !== "Unknown") filled.push("Album");
      if (ext.category) filled.push("Category");
      if (finalDescription !== "No description") filled.push("Description");
      if (ext.releaseDate) filled.push("Release Date");
      if (ext.external_link) filled.push("External Link");

      setForm((prev) => {
        const next = { ...prev };
        if (ext.name) next.name = ext.name;
        if (ext.artist) next.artist = ext.artist;
        if (ext.album && ext.album !== "Unknown") next.album = ext.album;
        if (ext.category) next.category = ext.category.toUpperCase();
        next.description = finalDescription;
        if (ext.releaseDate) next.releaseDate = ext.releaseDate;
        if (ext.external_link) next.external_link = ext.external_link;
        return next;
      });

      if (ext.category) {
        const upperCat = ext.category.toUpperCase();
        const exists = categories.some((c) => c.toUpperCase() === upperCat);
        if (!exists) {
          setIsNewCategory(true);
        } else {
          setIsNewCategory(false);
        }
      }

      setAutoFilledFields(filled);

      const ytName = (ext.name || parsed.title || "").trim();
      const ytArtist = (ext.artist || parsed.artist || "").trim();
      const ytQuery = [ytName, ytArtist].filter(Boolean).join(" ").trim();
      if (ytQuery) {
        void runYouTubeSearch(ytQuery, ytArtist || undefined);
      }

      if (result.isMusicNotation === true && result.duplicates.length === 0) {
        setTimeout(() => {
          detailsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
        }, 250);
      }
    } catch {
      if (reqId !== analysisReqId.current) return;
      // Silently keep filename pre-fill; let user fill details manually
      setAnalysis(null);
      setAutoFilledFields(parsed.title ? ["Song Name"] : []);
    } finally {
      if (reqId === analysisReqId.current) {
        setAnalyzing(false);
      }
    }
  };

  const resetForNextUpload = () => {
    analysisReqId.current++;
    setSuccess(false);
    setUploadedSong(null);
    setCountdown(3);
    setError("");
    setAnalyzing(false);
    setAnalysis(null);
    setShowPreview(false);
    setAutoFilledFields([]);
    setDescriptionSource(null);
    setIsNewCategory(false);
    setForm({
      name: "",
      album: "Unknown",
      artist: "",
      category: "",
      description: "",
      external_link: "",
      releaseDate: "",
    });
    setFiles({
      pdf_sheet: null,
      audio_file: null,
      video_file: null,
      coverImage: null,
    });
    resetYouTubeState();
    if (pdfInputRef.current) pdfInputRef.current.value = "";
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  useEffect(() => {
    if (!success) return;
    const timer = window.setInterval(() => {
      setCountdown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [success]);

  useEffect(() => {
    if (success && countdown === 0) {
      resetForNextUpload();
    }
  }, [success, countdown]);

  const removePdf = () => {
    analysisReqId.current++;
    setFiles((prev) => ({ ...prev, pdf_sheet: null }));
    setShowPreview(false);
    setAnalysis(null);
    setAnalyzing(false);
    setAutoFilledFields([]);
    resetYouTubeState();
    if (pdfInputRef.current) pdfInputRef.current.value = "";
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragging(false);
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) handlePdfSelected(dropped);
  };

  const submit = async () => {
    setError("");
    if (!files.pdf_sheet) {
      setError("Please upload the PDF sheet document first.");
      return;
    }
    const missing: string[] = [];
    if (!form.name.trim()) missing.push("Song Name");
    if (!form.artist.trim()) missing.push("Artist");
    if (!form.category.trim()) missing.push("Category");
    if (!form.album.trim()) missing.push("Album");
    if (!form.description.trim()) missing.push("Description");
    if (missing.length > 0) {
      setError(
        `Missing required field${missing.length > 1 ? "s" : ""}: ${missing.join(", ")}.`
      );
      return;
    }

    const data = new FormData();
    Object.entries(form).forEach(([k, v]) => {
      if (v) data.append(k, v);
    });
    if (!form.releaseDate) {
      data.append("releaseDate", new Date().toISOString().split("T")[0]);
    }
    Object.entries(files).forEach(([k, f]) => {
      if (f) data.append(k, f);
    });

    try {
      setLoading(true);
      const res = await uploadSong(data);
      const saved = res?.data;
      setUploadedSong({
        id: saved?.id,
        slug: saved?.slug || null,
        name: saved?.name || form.name.trim(),
      });
      setCountdown(3);
      setSuccess(true);
      // Refresh categories in case a new one was just added
      getAllCategories()
        .then((catRes) => {
          const list: string[] = (catRes.data.categories || []).filter(
            (c: string) => c && c.toLowerCase() !== "all"
          );
          setCategories(list);
        })
        .catch(() => {});
    } catch (err: any) {
      const status = err?.response?.status;
      const serverMsg = err?.response?.data?.message;
      const parsedMsg = Array.isArray(serverMsg)
        ? serverMsg.join(", ")
        : typeof serverMsg === "string"
          ? serverMsg
          : "";

      if (status === 401) {
        setError("Your session has expired. Please sign in again to upload.");
      } else if (status === 413) {
        setError(
          "One or more files are too large. Please upload smaller files and try again."
        );
      } else if (status === 400 && parsedMsg) {
        setError(`Please check your song details: ${parsedMsg}`);
      } else if (err?.code === "ERR_NETWORK" || !err?.response) {
        setError(
          "Unable to reach the server. Please check your internet connection and try again."
        );
      } else {
        setError(
          "Upload could not be completed right now. Please try again later."
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const hasPdf = Boolean(files.pdf_sheet);
  const hasDuplicates = Boolean(analysis && analysis.duplicates.length > 0);
  const notMusicSheet = analysis?.isMusicNotation === false;

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,700;0,900&family=DM+Sans:wght@400;500;600;700&display=swap');
        .up-display { font-family: 'Playfair Display', serif; }
        .up-body    { font-family: 'DM Sans', sans-serif; }
        @keyframes upFadeUp {
          from { opacity:0; transform:translateY(12px); }
          to   { opacity:1; transform:translateY(0); }
        }
        .up-f1 { animation: upFadeUp .35s .04s both; }
        .up-f2 { animation: upFadeUp .4s .08s both; }
        .up-reveal { animation: upFadeUp .4s cubic-bezier(.22,1,.36,1) both; }
        @keyframes upShrinkBar {
          from { transform: scaleX(1); }
          to   { transform: scaleX(0); }
        }
        .up-countdown-bar {
          transform-origin: left center;
          animation: upShrinkBar 3s linear forwards;
        }

        .up-input {
          width: 100%;
          padding: 10px 12px 10px 38px;
          background: #fff;
          border: 1px solid #e5e7eb;
          font-family: 'DM Sans', sans-serif;
          font-size: 13px;
          color: #111827;
          outline: none;
          transition: border-color .16s, box-shadow .16s;
        }
        .up-input::placeholder { color: #9ca3af; }
        .up-input:focus { border-color: #dc2626; box-shadow: 0 0 0 3px rgba(220,38,38,.07); }

        .up-select {
          width: 100%;
          padding: 10px 30px 10px 38px;
          background: #fff;
          border: 1px solid #e5e7eb;
          font-family: 'DM Sans', sans-serif;
          font-size: 13px;
          color: #111827;
          outline: none;
          appearance: none;
          -webkit-appearance: none;
          background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%23666' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E");
          background-repeat: no-repeat;
          background-position: right 12px center;
          transition: border-color .16s, box-shadow .16s;
          cursor: pointer;
        }
        .up-select:focus { border-color: #dc2626; box-shadow: 0 0 0 3px rgba(220,38,38,.07); }

        .up-textarea {
          width: 100%;
          padding: 10px 12px 10px 38px;
          background: #fff;
          border: 1px solid #e5e7eb;
          font-family: 'DM Sans', sans-serif;
          font-size: 13px;
          color: #111827;
          outline: none;
          resize: vertical;
          min-height: 96px;
          transition: border-color .16s, box-shadow .16s;
        }
        .up-textarea::placeholder { color: #9ca3af; }
        .up-textarea:focus { border-color: #dc2626; box-shadow: 0 0 0 3px rgba(220,38,38,.07); }

        .up-label {
          display: block;
          font-size: 11px;
          font-weight: 700;
          color: #6b7280;
          text-transform: uppercase;
          letter-spacing: .14em;
          margin-bottom: 6px;
          font-family: 'DM Sans', sans-serif;
        }
        .up-required::after { content: ' *'; color: #dc2626; }

        @keyframes upSuccessIn {
          from { opacity:0; transform:scale(.95) translateY(8px); }
          to   { opacity:1; transform:scale(1) translateY(0); }
        }
        .up-success-in { animation: upSuccessIn .4s cubic-bezier(.34,1.3,.64,1) both; }
      `}</style>

      <div className="p-5 lg:p-8 max-w-4xl mx-auto up-body">
        {/* ── Success popup (portaled to body, no dark backdrop) ── */}
        {success &&
          createPortal(
            <div className="fixed inset-0 z-[9999] pointer-events-none flex items-center justify-center p-4">
              <div
                role="dialog"
                aria-live="polite"
                className="up-success-in pointer-events-auto bg-white border border-gray-200 shadow-2xl w-full max-w-sm overflow-hidden relative"
              >
                <div className="h-[4px] bg-green-100 w-full">
                  <div className="h-full bg-green-500 up-countdown-bar" />
                </div>
                <button
                  type="button"
                  onClick={resetForNextUpload}
                  aria-label="Close notification"
                  className="absolute top-3 right-3 p-1 text-gray-400 hover:text-gray-700 transition-colors cursor-pointer"
                >
                  <X size={15} />
                </button>
                <div className="px-6 py-7 flex flex-col items-center text-center gap-3.5">
                  <div className="w-12 h-12 bg-green-50 border border-green-200 flex items-center justify-center">
                    <CheckCircle2 size={24} className="text-green-600" />
                  </div>
                  <div className="space-y-1">
                    <p className="text-[10px] font-bold uppercase tracking-[.2em] text-green-600">
                      Upload Complete
                    </p>
                    <p className="up-display text-2xl font-black text-gray-900">
                      Song Published!
                    </p>
                    {uploadedSong?.name && (
                      <p className="text-sm font-semibold text-gray-700 pt-0.5 line-clamp-2">
                        {uploadedSong.name}
                      </p>
                    )}
                    <p className="text-gray-400 text-xs pt-1">
                      Ready for another upload in{" "}
                      <span className="font-bold text-gray-700">{countdown}s</span>…
                    </p>
                  </div>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full pt-1">
                    {uploadedSong?.id && (
                      <button
                        type="button"
                        onClick={() => {
                          setSuccess(false);
                          navigate(getSongPath(uploadedSong));
                        }}
                        className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-red-600 text-white text-xs font-bold uppercase tracking-wider hover:bg-red-700 transition-colors cursor-pointer"
                      >
                        <ExternalLink size={13} />
                        View Song
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={resetForNextUpload}
                      className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-gray-950 text-white text-xs font-bold uppercase tracking-wider hover:bg-gray-800 transition-colors cursor-pointer"
                    >
                      <Upload size={13} />
                      Upload Another
                    </button>
                  </div>
                </div>
              </div>
            </div>,
            document.body
          )}

        <div className="space-y-6">
          {/* ── Page header + Stepper ── */}
          <div className="up-f1 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="text-[10px] font-bold text-red-500 uppercase tracking-[.22em] mb-2">Dashboard</p>
              <h1 className="up-display text-3xl lg:text-4xl font-black text-gray-900 leading-tight">
                Upload Song<span className="text-red-600">.</span>
              </h1>
              <p className="text-gray-400 text-sm mt-1">
                Upload the PDF sheet first — we&apos;ll verify it, check for duplicates, and pre-fill the form for you.
              </p>
            </div>

            {/* Compact 2-step indicator */}
            <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[.14em] shrink-0">
              <div
                className={`flex items-center gap-1.5 px-3 py-1.5 border transition-colors ${
                  hasPdf
                    ? "bg-green-50 border-green-200 text-green-700"
                    : "bg-red-600 border-red-600 text-white"
                }`}
              >
                {hasPdf ? <Check size={12} /> : <span>01</span>}
                <span>Document</span>
              </div>
              <ArrowRight size={13} className="text-gray-300" />
              <div
                className={`flex items-center gap-1.5 px-3 py-1.5 border transition-colors ${
                  hasPdf
                    ? "bg-gray-950 border-gray-950 text-white"
                    : "bg-white border-gray-200 text-gray-400"
                }`}
              >
                <span>02</span>
                <span>Details</span>
              </div>
            </div>
          </div>

          {/* ── Error banner ── */}
          {error && (
            <div
              ref={errorRef}
              role="alert"
              tabIndex={-1}
              className="up-f1 flex items-start gap-3 px-4 py-3 bg-red-50 border border-red-200 scroll-mt-6"
            >
              <AlertTriangle size={15} className="text-red-500 shrink-0 mt-0.5" />
              <p className="text-sm text-red-700 font-medium break-words">{error}</p>
              <button
                onClick={() => setError("")}
                className="ml-auto text-red-400 hover:text-red-600 shrink-0 cursor-pointer"
                aria-label="Dismiss error"
              >
                <X size={14} />
              </button>
            </div>
          )}

          {/* ═══════════════════════════════════════════
              STEP 1 — UPLOAD PDF DOCUMENT FIRST
             ═══════════════════════════════════════════ */}
          <div className="up-f2 bg-white border border-gray-200">
            <div
              className={`h-[3px] transition-colors ${
                notMusicSheet
                  ? "bg-red-600"
                  : hasDuplicates
                    ? "bg-amber-500"
                    : hasPdf && !analyzing
                      ? "bg-green-500"
                      : "bg-red-600"
              }`}
            />
            <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="text-[10px] font-bold uppercase tracking-[.18em] px-2 py-0.5 bg-gray-950 text-white">
                  Step 1
                </span>
                <p className="text-[11px] font-bold text-gray-700 uppercase tracking-[.16em]">
                  Upload Music Sheet (PDF) <span className="text-red-600">*</span>
                </p>
              </div>
              {analyzing ? (
                <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[.14em] text-red-600">
                  <Loader2 size={12} className="animate-spin" /> Analyzing…
                </span>
              ) : hasPdf && analysis?.isMusicNotation === true ? (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-[.14em] text-green-600">
                  <ShieldCheck size={13} /> Music Sheet Verified
                </span>
              ) : notMusicSheet ? (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-[.14em] text-red-600">
                  <ShieldAlert size={13} /> Check Document
                </span>
              ) : null}
            </div>

            <div className="p-6">
              <input
                ref={pdfInputRef}
                type="file"
                accept="application/pdf,.pdf"
                className="hidden"
                onChange={(e) => handlePdfSelected(e.target.files?.[0])}
              />

              {!files.pdf_sheet ? (
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => pdfInputRef.current?.click()}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      pdfInputRef.current?.click();
                    }
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragging(true);
                  }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={handleDrop}
                  className={`cursor-pointer border-2 border-dashed px-6 py-14 sm:py-16 flex flex-col items-center justify-center text-center gap-4 transition-all duration-200 ${
                    dragging
                      ? "border-red-500 bg-red-50 scale-[1.005]"
                      : "border-gray-200 bg-[#faf9f7] hover:border-red-400 hover:bg-red-50/40"
                  }`}
                >
                  <div
                    className={`w-16 h-16 flex items-center justify-center border transition-colors ${
                      dragging
                        ? "bg-red-600 border-red-600 text-white"
                        : "bg-white border-gray-200 text-red-500"
                    }`}
                  >
                    <FileMusic size={28} />
                  </div>
                  <div className="space-y-1.5 max-w-md">
                    <p className="up-display text-xl sm:text-2xl font-bold text-gray-900">
                      {dragging ? "Drop your PDF here" : "Drop your music sheet PDF here"}
                    </p>
                    <p className="text-sm text-gray-500">
                      We&apos;ll verify it&apos;s music notation, check if it&apos;s already in the archive, and pre-fill your form automatically.
                    </p>
                  </div>
                  <div className="flex items-center gap-2 px-6 py-2.5 bg-red-600 text-white text-xs font-semibold uppercase tracking-wider hover:bg-red-700 transition-colors shadow-[0_4px_16px_rgba(220,38,38,.22)]">
                    <Upload size={14} /> Choose PDF Document
                  </div>
                  <p className="text-[11px] text-gray-400 uppercase tracking-[.16em]">
                    PDF format only · AI-assisted check
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Attached file summary */}
                  <div className="flex flex-col sm:flex-row sm:items-center gap-4 p-4 bg-[#faf9f7] border border-gray-200">
                    <div className="w-12 h-12 bg-white border border-gray-200 flex items-center justify-center text-red-600 shrink-0">
                      <FileMusic size={22} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-gray-900 truncate">
                        {files.pdf_sheet.name}
                      </p>
                      <p className="text-xs text-gray-500 mt-0.5">
                        PDF Document · {(files.pdf_sheet.size / 1024 / 1024).toFixed(2)} MB
                        {analysis?.pageCount ? ` · ${analysis.pageCount} page${analysis.pageCount > 1 ? "s" : ""}` : ""}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {pdfPreviewUrl && (
                        <button
                          type="button"
                          onClick={() => setShowPreview((p) => !p)}
                          className="flex items-center gap-1.5 px-3 py-2 bg-white border border-gray-200 text-xs font-semibold text-gray-700 hover:border-gray-400 transition-colors cursor-pointer"
                        >
                          {showPreview ? <EyeOff size={13} /> : <Eye size={13} />}
                          {showPreview ? "Hide" : "Preview"}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => pdfInputRef.current?.click()}
                        className="flex items-center gap-1.5 px-3 py-2 bg-white border border-gray-200 text-xs font-semibold text-gray-700 hover:border-red-300 hover:text-red-600 transition-colors cursor-pointer"
                      >
                        <RefreshCw size={13} /> Replace
                      </button>
                      <button
                        type="button"
                        onClick={removePdf}
                        className="flex items-center justify-center w-9 h-9 bg-white border border-gray-200 text-gray-400 hover:border-red-300 hover:text-red-600 transition-colors cursor-pointer"
                        title="Remove PDF"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  </div>

                  {/* Analyzing state */}
                  {analyzing && (
                    <div className="flex items-center gap-3 px-4 py-3.5 bg-red-50/60 border border-red-100">
                      <Loader2 size={16} className="text-red-600 animate-spin shrink-0" />
                      <div className="text-xs sm:text-sm text-gray-700">
                        <p className="font-semibold text-gray-900">Reading your document…</p>
                        <p className="text-gray-500 text-xs mt-0.5">
                          Verifying music notation, reading song details, and checking the library for duplicates.
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Notation verification banner */}
                  {!analyzing && analysis && (
                    <div
                      className={`flex items-start gap-3 px-4 py-3 border ${
                        analysis.isMusicNotation === true
                          ? "bg-green-50 border-green-200"
                          : analysis.isMusicNotation === "uncertain"
                            ? "bg-amber-50 border-amber-200"
                            : "bg-red-50 border-red-200"
                      }`}
                    >
                      {analysis.isMusicNotation === true ? (
                        <ShieldCheck size={17} className="text-green-600 shrink-0 mt-0.5" />
                      ) : (
                        <ShieldAlert
                          size={17}
                          className={
                            analysis.isMusicNotation === "uncertain"
                              ? "text-amber-600 shrink-0 mt-0.5"
                              : "text-red-600 shrink-0 mt-0.5"
                          }
                        />
                      )}
                      <div className="text-xs sm:text-sm min-w-0 flex-1">
                        <p
                          className={`font-bold ${
                            analysis.isMusicNotation === true
                              ? "text-green-800"
                              : analysis.isMusicNotation === "uncertain"
                                ? "text-amber-800"
                                : "text-red-800"
                          }`}
                        >
                          {analysis.isMusicNotation === true
                            ? "Valid music notation detected"
                            : analysis.isMusicNotation === "uncertain"
                              ? "Could not automatically confirm notes"
                              : "This PDF may not be a music sheet"}
                        </p>
                        <p
                          className={`text-xs mt-0.5 leading-relaxed ${
                            analysis.isMusicNotation === true
                              ? "text-green-700"
                              : analysis.isMusicNotation === "uncertain"
                                ? "text-amber-700"
                                : "text-red-700"
                          }`}
                        >
                          {analysis.notationReason}
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Duplicate check warning */}
                  {!analyzing && hasDuplicates && analysis && (
                    <div className="border border-amber-300 bg-amber-50/70">
                      <div className="px-4 py-3 border-b border-amber-200 flex items-center gap-2">
                        <Copy size={14} className="text-amber-700 shrink-0" />
                        <p className="text-xs font-bold uppercase tracking-[.14em] text-amber-800">
                          Similar song{analysis.duplicates.length > 1 ? "s" : ""} already in InotaVault
                        </p>
                      </div>
                      <div className="divide-y divide-amber-200/70">
                        {analysis.duplicates.map((dup) => (
                          <div
                            key={dup.id}
                            className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <p className="text-sm font-bold text-gray-900 truncate">
                                  {dup.name}
                                </p>
                                <span
                                  className={`px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider ${
                                    dup.matchType === "exact"
                                      ? "bg-red-100 text-red-700"
                                      : dup.matchType === "high"
                                        ? "bg-amber-200 text-amber-900"
                                        : "bg-white text-gray-600 border border-gray-200"
                                  }`}
                                >
                                  {dup.matchType === "exact"
                                    ? "Exact Match"
                                    : dup.matchType === "high"
                                      ? "Strong Match"
                                      : "Possible Match"}
                                </span>
                              </div>
                              <p className="text-xs text-gray-600 mt-0.5">
                                {dup.artist || "Unknown artist"} · {dup.category} — {dup.reason}
                              </p>
                            </div>
                            <a
                              href={getSongPath(dup)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-3 py-1.5 bg-white border border-amber-300 text-xs font-semibold text-amber-900 hover:bg-amber-100 transition-colors shrink-0"
                            >
                              View <ExternalLink size={11} />
                            </a>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Autofill notice */}
                  {!analyzing && autoFilledFields.length > 0 && (
                    <div className="flex items-center gap-2 text-xs text-gray-600 bg-[#faf9f7] border border-gray-200 px-3.5 py-2">
                      <Sparkles size={13} className="text-red-500 shrink-0" />
                      <span>
                        Auto-filled <strong className="text-gray-800">{autoFilledFields.join(", ")}</strong>. Every field below is editable — please review before uploading.
                      </span>
                    </div>
                  )}

                  {showPreview && pdfPreviewUrl && (
                    <div className="border border-gray-200 bg-gray-900 overflow-hidden">
                      <iframe
                        src={pdfPreviewUrl}
                        title="PDF Sheet Preview"
                        className="w-full h-[380px] bg-white"
                      />
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* ═══════════════════════════════════════════
              STEP 2 — SONG DETAILS & OPTIONAL MEDIA
             ═══════════════════════════════════════════ */}
          {hasPdf ? (
            <div ref={detailsRef} className="space-y-6 up-reveal scroll-mt-6">
              {/* Song Details */}
              <div className="bg-white border border-gray-200">
                <div className="h-[3px] bg-red-600" />
                <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="text-[10px] font-bold uppercase tracking-[.18em] px-2 py-0.5 bg-red-600 text-white">
                      Step 2
                    </span>
                    <p className="text-[11px] font-bold text-gray-700 uppercase tracking-[.16em]">
                      Song Details
                    </p>
                  </div>
                  <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-[.14em]">
                    Editable
                  </span>
                </div>
                <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-5">
                  {/* Song Name */}
                  <div>
                    <label className="up-label up-required">Song Name</label>
                    <div className="relative">
                      <Mic2 size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                      <input
                        name="name"
                        value={form.name}
                        onChange={handleChange}
                        placeholder="e.g. Nyagasani Urakarama"
                        className="up-input"
                      />
                    </div>
                  </div>

                  {/* Artist */}
                  <div>
                    <label className="up-label up-required">Artist / Composer</label>
                    <div className="relative">
                      <Mic2 size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                      <input
                        name="artist"
                        value={form.artist}
                        onChange={handleChange}
                        placeholder="Composer or artist name"
                        className="up-input"
                      />
                    </div>
                  </div>

                  {/* Category */}
                  <div>
                    <label className="up-label up-required">Category</label>
                    <div className="relative">
                      <Tag size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none z-10" />
                      <select
                        name="category"
                        value={isNewCategory ? "__new__" : form.category}
                        onChange={(e) => {
                          if (e.target.value === "__new__") {
                            setIsNewCategory(true);
                            setForm((prev) => ({ ...prev, category: "" }));
                          } else {
                            setIsNewCategory(false);
                            handleChange(e);
                          }
                        }}
                        className="up-select"
                      >
                        <option value="">Select category…</option>
                        {categories.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                        <option value="__new__">+ Add new category</option>
                      </select>
                    </div>
                    {analysis?.categoryReason && (
                      <p className="mt-1.5 text-[11px] text-gray-500 flex items-start gap-1.5 leading-snug">
                        <Sparkles size={11} className="text-red-500 shrink-0 mt-0.5" />
                        <span>{analysis.categoryReason}</span>
                      </p>
                    )}
                  </div>

                  {/* Album */}
                  <div>
                    <label className="up-label up-required">Album</label>
                    <div className="relative">
                      <BookOpen size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                      <input
                        name="album"
                        value={form.album}
                        onChange={handleChange}
                        placeholder="Album name"
                        className="up-input"
                      />
                    </div>
                  </div>

                  {/* New Category input */}
                  {isNewCategory && (
                    <div className="md:col-span-2">
                      <label className="up-label up-required">New Category Name</label>
                      <div className="relative">
                        <Plus size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                        <input
                          type="text"
                          value={form.category}
                          placeholder="e.g. GUTURA, GUHAZWA, BIKIRAMARIYA…"
                          onChange={(e) =>
                            setForm((prev) => ({ ...prev, category: e.target.value }))
                          }
                          className="up-input"
                        />
                      </div>
                    </div>
                  )}

                  {/* Release Date */}
                  <div>
                    <label className="up-label">Release Date</label>
                    <div className="relative">
                      <CalendarDays size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                      <input
                        type="date"
                        name="releaseDate"
                        value={form.releaseDate}
                        onChange={handleChange}
                        className="up-input"
                      />
                    </div>
                  </div>

                  {/* External Link */}
                  <div>
                    <label className="up-label">YouTube / External Link</label>
                    <div className="relative">
                      <Link2 size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                      <input
                        name="external_link"
                        value={form.external_link}
                        onChange={handleChange}
                        placeholder="https://youtube.com/..."
                        className="up-input"
                      />
                    </div>
                  </div>

                  {/* YouTube Suggestions Picker */}
                  <div className="md:col-span-2 border border-gray-200 bg-[#faf9f7]">
                    <div className="px-4 py-3 border-b border-gray-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      <div className="flex items-center gap-2">
                        <Youtube size={16} className="text-red-600 shrink-0" />
                        <p className="text-[11px] font-bold uppercase tracking-[.14em] text-gray-700">
                          YouTube Matches
                        </p>
                        {!youtubeLoading && youtubeResults.length > 0 && (
                          <span className="px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider bg-red-50 text-red-700 border border-red-200">
                            {youtubeResults.length} results
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 w-full sm:w-auto sm:min-w-[300px]">
                        <div className="relative flex-1">
                          <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                          <input
                            type="text"
                            value={youtubeQuery}
                            onChange={(e) => setYoutubeQuery(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                void runYouTubeSearch(youtubeQuery, form.artist || undefined);
                              }
                            }}
                            placeholder="Search song on YouTube..."
                            className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-white border border-gray-200 text-gray-800 focus:outline-none focus:border-red-500 transition-colors"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            void runYouTubeSearch(
                              youtubeQuery || [form.name, form.artist].filter(Boolean).join(" "),
                              form.artist || undefined
                            )
                          }
                          disabled={youtubeLoading || !(youtubeQuery.trim() || form.name.trim())}
                          className="px-3 py-1.5 bg-red-600 text-white text-[11px] font-bold uppercase tracking-wider hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors shrink-0 inline-flex items-center gap-1.5"
                        >
                          {youtubeLoading ? (
                            <Loader2 size={12} className="animate-spin" />
                          ) : (
                            <Search size={12} />
                          )}
                          Search
                        </button>
                      </div>
                    </div>

                    {/* Inline YouTube Player for Play / Replay */}
                    {previewingVideo && (
                      <div className="p-4 border-b border-gray-200 bg-white">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2.5">
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-gray-900 truncate">
                              {previewingVideo.title}
                            </p>
                            <p className="text-[11px] text-gray-500 truncate">
                              {previewingVideo.channel}
                              {previewingVideo.duration ? ` · ${previewingVideo.duration}` : ""}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => handlePlayOrReplayVideo(previewingVideo)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-gray-100 text-gray-700 hover:bg-gray-200 border border-gray-200 transition-colors"
                            >
                              <RotateCcw size={11} />
                              Replay
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSelectYouTubeVideo(previewingVideo)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold transition-colors ${
                                form.external_link === previewingVideo.url
                                  ? "bg-green-600 text-white"
                                  : "bg-red-600 text-white hover:bg-red-700"
                              }`}
                            >
                              <Check size={11} />
                              {form.external_link === previewingVideo.url
                                ? "Link Selected"
                                : "Use This Link"}
                            </button>
                            <button
                              type="button"
                              onClick={() => setPreviewingVideo(null)}
                              aria-label="Close preview"
                              className="p-1 text-gray-500 hover:text-gray-800 border border-gray-200 bg-white transition-colors"
                            >
                              <X size={13} />
                            </button>
                          </div>
                        </div>
                        <div className="relative w-full aspect-video bg-black border border-gray-200 overflow-hidden">
                          <iframe
                            key={`${previewingVideo.videoId}-${replayKey}`}
                            src={`https://www.youtube.com/embed/${previewingVideo.videoId}?autoplay=1&rel=0`}
                            title={previewingVideo.title}
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                            allowFullScreen
                            className="w-full h-full"
                          />
                        </div>
                      </div>
                    )}

                    {/* Results / States */}
                    <div className="p-3">
                      {youtubeLoading ? (
                        <div className="flex items-center justify-center gap-2 py-6 text-xs text-gray-500">
                          <Loader2 size={15} className="animate-spin text-red-600" />
                          <span>Searching YouTube for matching performances…</span>
                        </div>
                      ) : youtubeError ? (
                        <div className="py-4 px-3 text-xs text-amber-800 bg-amber-50 border border-amber-200">
                          {youtubeError}
                        </div>
                      ) : youtubeResults.length === 0 ? (
                        <div className="py-5 text-center text-xs text-gray-500">
                          {youtubeSearched
                            ? "No matching YouTube videos found. Try editing the search query above."
                            : "Upload a PDF to auto-search YouTube, or click Search to find matching performances."}
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {youtubeResults.map((video) => {
                            const isSelected = form.external_link === video.url;
                            const isPlaying = previewingVideo?.videoId === video.videoId;
                            return (
                              <div
                                key={video.videoId}
                                className={`flex flex-col sm:flex-row items-stretch sm:items-center gap-3 p-2.5 bg-white border transition-colors ${
                                  isSelected
                                    ? "border-red-500 ring-1 ring-red-200"
                                    : isPlaying
                                      ? "border-gray-400"
                                      : "border-gray-200 hover:border-gray-300"
                                }`}
                              >
                                {/* Thumbnail */}
                                <button
                                  type="button"
                                  onClick={() => handlePlayOrReplayVideo(video)}
                                  className="relative w-full sm:w-32 aspect-video shrink-0 bg-gray-900 overflow-hidden group cursor-pointer"
                                  title={isPlaying ? "Replay video" : "Play preview"}
                                >
                                  <img
                                    src={video.thumbnail}
                                    alt={video.title}
                                    className="w-full h-full object-cover group-hover:opacity-80 transition-opacity"
                                    loading="lazy"
                                  />
                                  <span className="absolute inset-0 flex items-center justify-center bg-black/25 group-hover:bg-black/40 transition-colors">
                                    <span className="w-8 h-8 rounded-full bg-red-600/95 text-white flex items-center justify-center shadow">
                                      {isPlaying ? (
                                        <RotateCcw size={13} />
                                      ) : (
                                        <Play size={13} className="ml-0.5 fill-white" />
                                      )}
                                    </span>
                                  </span>
                                  {video.duration && (
                                    <span className="absolute bottom-1 right-1 px-1 py-0.5 text-[10px] font-semibold bg-black/80 text-white leading-none">
                                      {video.duration}
                                    </span>
                                  )}
                                </button>

                                {/* Info */}
                                <div className="flex-1 min-w-0">
                                  <p className="text-xs font-bold text-gray-900 line-clamp-2 leading-snug">
                                    {video.title}
                                  </p>
                                  <p className="text-[11px] text-gray-500 mt-1 truncate">
                                    {video.channel}
                                    {video.views ? ` · ${video.views} views` : ""}
                                    {video.published ? ` · ${video.published}` : ""}
                                  </p>
                                </div>

                                {/* Actions */}
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => handlePlayOrReplayVideo(video)}
                                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold border transition-colors ${
                                      isPlaying
                                        ? "bg-gray-900 text-white border-gray-900 hover:bg-gray-800"
                                        : "bg-white text-gray-700 border-gray-200 hover:bg-gray-50"
                                    }`}
                                  >
                                    {isPlaying ? (
                                      <>
                                        <RotateCcw size={11} />
                                        Replay
                                      </>
                                    ) : (
                                      <>
                                        <Play size={11} />
                                        Play
                                      </>
                                    )}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleSelectYouTubeVideo(video)}
                                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-bold border transition-colors ${
                                      isSelected
                                        ? "bg-green-600 text-white border-green-600"
                                        : "bg-red-600 text-white border-red-600 hover:bg-red-700"
                                    }`}
                                  >
                                    <Check size={11} />
                                    {isSelected ? "Selected" : "Choose"}
                                  </button>
                                  <a
                                    href={video.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    title="Open on YouTube"
                                    className="p-1.5 text-gray-500 hover:text-gray-800 border border-gray-200 bg-white transition-colors"
                                  >
                                    <ExternalLink size={12} />
                                  </a>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Description */}
                  <div className="md:col-span-2">
                    <label className="up-label up-required">Description</label>
                    <div className="relative">
                      <AlignLeft size={14} className="absolute left-3 top-3 text-gray-400 pointer-events-none" />
                      <textarea
                        name="description"
                        rows={4}
                        value={form.description}
                        onChange={handleChange}
                        placeholder="Describe this song — its context, usage, or significance…"
                        className="up-textarea"
                      />
                    </div>
                    {descriptionSource === "youtube" && (
                      <p className="mt-1.5 text-[11px] text-gray-500 flex items-center gap-1.5">
                        <Youtube size={11} className="text-red-500 shrink-0" />
                        <span>Fetched from YouTube because AI could not read a description — feel free to edit.</span>
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Optional Media */}
              <div className="bg-white border border-gray-200">
                <div className="h-[3px] bg-gray-950" />
                <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
                  <p className="text-[11px] font-bold text-gray-700 uppercase tracking-[.16em]">
                    Additional Media
                  </p>
                  <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-[.14em]">
                    Optional
                  </span>
                </div>
                <div className="p-6 grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <UploadBox
                    label="Audio File"
                    accept="audio/*"
                    file={files.audio_file}
                    icon={<Headphones size={20} />}
                    color="green"
                    onChange={(f) => handleFile("audio_file", f)}
                  />
                  <UploadBox
                    label="Video File"
                    accept="video/*"
                    file={files.video_file}
                    icon={<Film size={20} />}
                    color="blue"
                    onChange={(f) => handleFile("video_file", f)}
                  />
                  <UploadBox
                    label="Cover Image"
                    accept="image/*"
                    file={files.coverImage}
                    icon={<ImageIcon size={20} />}
                    color="amber"
                    onChange={(f) => handleFile("coverImage", f)}
                  />
                </div>
              </div>

              {/* Submit */}
              <button
                onClick={submit}
                disabled={loading || analyzing}
                className="w-full flex items-center justify-center gap-2 py-4 bg-gray-950 text-white text-sm font-semibold uppercase tracking-wider hover:bg-red-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors duration-200 shadow-[0_8px_24px_rgba(0,0,0,.12)] cursor-pointer"
              >
                {loading ? (
                  <>
                    <Loader2 size={16} className="animate-spin" /> Uploading Song…
                  </>
                ) : analyzing ? (
                  <>
                    <Loader2 size={16} className="animate-spin" /> Analyzing Document…
                  </>
                ) : (
                  <>
                    <Upload size={16} /> Upload Song
                  </>
                )}
              </button>
            </div>
          ) : (
            <div className="bg-white/60 border border-dashed border-gray-200 px-6 py-5 flex items-center gap-3 text-gray-400">
              <span className="text-[10px] font-bold uppercase tracking-[.18em] px-2 py-0.5 bg-gray-200 text-gray-500">
                Step 2
              </span>
              <p className="text-xs sm:text-sm">
                Song details, optional audio/video, and cover image will unlock once you upload your PDF document above.
              </p>
            </div>
          )}
        </div>
      </div>
    </>
  );
}

/* ── Optional Upload Box Component ── */
function UploadBox({
  label,
  accept,
  file,
  icon,
  color,
  onChange,
}: {
  label: string;
  accept: string;
  file: File | null;
  icon: React.ReactNode;
  color: "green" | "blue" | "amber";
  onChange: (file?: File) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const colors = {
    green: { border: "#86efac", bg: "#f0fdf4", icon: "#16a34a" },
    blue: { border: "#93c5fd", bg: "#eff6ff", icon: "#2563eb" },
    amber: { border: "#fcd34d", bg: "#fffbeb", icon: "#d97706" },
  }[color];

  return (
    <div className="relative group">
      {file && (
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            onChange(undefined);
            if (inputRef.current) inputRef.current.value = "";
          }}
          className="absolute top-2 right-2 z-10 w-6 h-6 bg-white border border-gray-200 flex items-center justify-center text-gray-400 hover:text-red-600 hover:border-red-300 transition-colors cursor-pointer"
          title={`Remove ${label}`}
        >
          <X size={12} />
        </button>
      )}
      <label className="cursor-pointer block">
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          className="hidden"
          onChange={(e) => onChange(e.target.files?.[0])}
        />
        <div
          className="border-2 border-dashed p-5 flex flex-col items-center text-center gap-2.5 transition-all duration-200 group-hover:border-solid min-h-[140px] justify-center"
          style={{
            borderColor: file ? colors.border : "#e5e7eb",
            background: file ? colors.bg : "#fafaf9",
          }}
        >
          <div
            className="w-10 h-10 flex items-center justify-center"
            style={{ color: file ? colors.icon : "#9ca3af" }}
          >
            {icon}
          </div>
          <div className="min-w-0 w-full">
            <p className="text-sm font-semibold text-gray-700">{label}</p>
            {file ? (
              <p
                className="text-xs mt-1 font-medium truncate px-2"
                style={{ color: colors.icon }}
              >
                {file.name}
              </p>
            ) : (
              <p className="text-xs text-gray-400 mt-1">Click to attach</p>
            )}
          </div>
          {file && (
            <div
              className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5"
              style={{ background: colors.border + "50", color: colors.icon }}
            >
              {(file.size / 1024 / 1024).toFixed(2)} MB
            </div>
          )}
        </div>
      </label>
    </div>
  );
}
