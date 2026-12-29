import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { api } from "../api/api";
import authApi from "../api/axios";
import { getSimilarRecommendations } from "../api/recommendations.api";
import logo from "../assets/logo.png";
import icon from "../assets/icon.png";
import CommentsSection from "../components/CommentSection";
import { getLikes, postLikes } from "../api/likes.api";
import SuccessMessage from "../components/SuccessMessage";
import FailMessage from "../components/FailMessage";
import { getSongPath, isUuid } from "../utils/songUrl";
import {
  ArrowLeft, ArrowRight, Heart, MessageSquare, Share2, Download,
  Eye, Music, Film, Headphones, ChevronRight, Sparkles,
  Columns2, ExternalLink, Play,
} from "lucide-react";

interface Song {
  id: string;
  slug?: string | null;
  name: string;
  artist: string;
  pdf_sheet?: string;
  audio_file?: string;
  video_file?: string;
  external_link?: string;
  description?: string;
  view_count: number;
  category?: string;
  likes?: number;
  reason?: string;
}

export default function SongView() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [song, setSong] = useState<Song | null>(null);
  const [relatedSongs, setRelatedSongs] = useState<Song[]>([]);
  const [relatedPoweredBy, setRelatedPoweredBy] = useState<"groq" | "hybrid" | null>(null);
  const [comments, setComments] = useState([]);
  const [activeTab, setActiveTab] = useState<"split" | "video" | "pdf" | "audio">("pdf");
  const [loading, setLoading] = useState(true);
  const [isLiked, setIsLiked] = useState(false);
  const [likes, setLikes] = useState(0);
  const [active_comments, setActiveComments] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [success_message, setSuccessMessage] = useState("");
  const [showFail, setShowFail] = useState(false);
  const [fail_message, setFailMessage] = useState("");
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    fetchSong();
    const onScroll = () => setScrolled(window.scrollY > 60);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [id]);

  // Always prioritize Sheet Music first on load, then Video, then Audio
  useEffect(() => {
    if (!song) return;
    const hasVid = Boolean(song.video_file || song.external_link);
    const hasSheet = Boolean(song.pdf_sheet);
    if (hasSheet) setActiveTab("pdf");
    else if (hasVid) setActiveTab("video");
    else if (song.audio_file) setActiveTab("audio");
  }, [song?.id]);

  const logInteraction = async (songUuid: string) => {
    try {
      await authApi.post('/song-interactions', {
        action: "view",
        song_id: songUuid,
      });
    } catch (error) { console.log(error); }
  };

  const fetchSong = async () => {
    if (!id) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await api.get(`/songs/song/${encodeURIComponent(id)}`);
      const loaded: Song | null = res.data;
      setSong(loaded);
      if (!loaded?.id) return;

      // Upgrade old UUID links in the address bar to clean readable slug URLs
      if (loaded.slug && id && isUuid(id) && id !== loaded.slug) {
        navigate(`/songs/${encodeURIComponent(loaded.slug)}`, { replace: true });
      }

      const realId = loaded.id;
      void logInteraction(realId);
      void getComments(realId);
      void getLikesCount(realId);

      try {
        const recRes = await getSimilarRecommendations(realId, 5);
        setRelatedPoweredBy(recRes.data?.poweredBy || null);
        setRelatedSongs(
          (recRes.data?.songs || []).map((s) => ({
            ...s,
            artist: s.artist || "Unknown Composer",
            pdf_sheet: s.pdf_sheet || undefined,
            audio_file: s.audio_file || undefined,
            video_file: s.video_file || undefined,
            external_link: s.external_link || undefined,
            description: s.description || undefined,
          }))
        );
      } catch {
        setRelatedPoweredBy(null);
        const related = await api.get(`/songs/allsong?category=${encodeURIComponent(loaded.category || "ALL")}&page=1&limit=6`);
        setRelatedSongs(related.data.paginatedSong.filter((s: Song) => s.id !== realId));
      }
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleLike = async () => {
    if (!song?.id) return;
    try {
      const res = await postLikes(song.id);
      setLikes(res.data);
      setIsLiked(true);
      setSong({ ...song, likes: (song.likes || 0) + 1 });
    } catch (err: any) {
      setShowFail(true);
      setFailMessage("Please log in to like this song");
      setTimeout(() => setShowFail(false), 3000);
    }
  };

  const getLikesCount = async (songUuid: string) => {
    try {
      const res = await getLikes(songUuid);
      setLikes(res.data);
    } catch (error) { console.error(error); }
  };

  const handleShare = () => {
    navigator.clipboard.writeText(window.location.href);
    setSuccessMessage("Link copied to clipboard!");
    setShowSuccess(true);
    setTimeout(() => setShowSuccess(false), 3000);
  };

  const getComments = async (songUuid: string) => {
    try {
      const res = await api.get(`/comments/allComments?song_id=${songUuid}`);
      setComments(res.data);
    } catch (error) { console.error(error); }
  };

  const getYoutubeEmbedUrl = (url: string) => {
    try {
      const parsed = new URL(url);
      let videoId: string | null = null;
      if (parsed.hostname.includes("youtu.be")) {
        videoId = parsed.pathname.split("/").filter(Boolean)[0] || null;
      } else if (parsed.pathname.includes("/shorts/")) {
        videoId = parsed.pathname.split("/shorts/")[1]?.split("/")[0] || null;
      } else if (parsed.pathname.includes("/embed/")) {
        videoId = parsed.pathname.split("/embed/")[1]?.split("/")[0] || null;
      } else {
        videoId = parsed.searchParams.get("v") || parsed.pathname.split("/").filter(Boolean).pop() || null;
      }
      if (!videoId) return null;
      return `https://www.youtube.com/embed/${encodeURIComponent(videoId)}?enablejsapi=1&rel=0`;
    } catch { return null; }
  };

  /* ── LOADING ── */
  if (loading || !song) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#f8f5f0]">
        <div className="relative flex items-center justify-center mb-6">
          <div className="w-16 h-16 border-[3px] border-gray-200 border-t-red-600 rounded-full animate-spin" />
          <img src={icon} className="absolute w-7 opacity-70" alt="Loading" />
        </div>
        <p className="text-gray-400 text-sm tracking-[.2em] uppercase" style={{ fontFamily: "'DM Sans',sans-serif" }}>
          Loading Song…
        </p>
      </div>
    );
  }

  const hasVideo = Boolean(song.video_file || song.external_link);
  const hasPdf = Boolean(song.pdf_sheet);
  const hasAudio = Boolean(song.audio_file);
  const canSplit = hasVideo && hasPdf;
  const youtubeEmbedUrl = song.external_link ? getYoutubeEmbedUrl(song.external_link) : null;
  const hasTabs = [hasVideo, hasPdf, hasAudio].filter(Boolean).length > 1;
  const isSplit = canSplit && activeTab === "split";
  const showVideoPane = activeTab === "split" || activeTab === "video";
  const showPdfPane = activeTab === "split" || activeTab === "pdf";
  const showAudioPane = activeTab === "audio";

  return (
    <>
      <style>{`
        .sv-display { font-family: 'Playfair Display', serif; }
        .sv-body    { font-family: 'DM Sans', sans-serif; }

        @keyframes svFadeUp {
          from { opacity:0; transform:translateY(16px); }
          to   { opacity:1; transform:translateY(0); }
        }
        @keyframes svArrowNudge {
          0%, 100% { transform: translateX(0); }
          50%      { transform: translateX(5px); }
        }
        @keyframes svGlowPulse {
          0%, 100% { box-shadow: 0 0 0 0 rgba(220, 38, 38, 0.55); }
          50%      { box-shadow: 0 0 0 6px rgba(220, 38, 38, 0); }
        }
        .sv-fade-1 { animation: svFadeUp .5s .05s both; }
        .sv-fade-2 { animation: svFadeUp .5s .15s both; }
        .sv-fade-3 { animation: svFadeUp .5s .25s both; }
        .sv-arrow-nudge { animation: svArrowNudge 1.1s ease-in-out infinite; }
        .sv-video-cta { animation: svGlowPulse 2s ease-in-out infinite; }

        .tab-active {
          background: #dc2626;
          color: #fff;
        }
        .tab-inactive {
          background: rgba(255,255,255,.10);
          color: rgba(255,255,255,.85);
          border: 1px solid rgba(255,255,255,.15);
        }
        .tab-inactive:hover {
          background: rgba(255,255,255,.18);
          color: #fff;
          border-color: rgba(255,255,255,.3);
        }
        .related-card:hover .related-title { color: #dc2626; }
        .action-btn {
          display: flex;
          align-items: center;
          gap: 6px;
          padding: 8px 16px;
          font-size: 12px;
          font-weight: 600;
          letter-spacing: .06em;
          text-transform: uppercase;
          border: 1px solid #e5e7eb;
          background: white;
          color: #374151;
          transition: all .2s ease;
          cursor: pointer;
          white-space: nowrap;
        }
        .action-btn:hover { border-color: #dc2626; color: #dc2626; background: #fef2f2; }
        .action-btn.liked  { border-color: #dc2626; color: #dc2626; background: #fef2f2; }
        .action-btn.primary { background: #dc2626; border-color: #dc2626; color: white; }
        .action-btn.primary:hover { background: #b91c1c; }
      `}</style>

      <div className="min-h-screen bg-[#f8f5f0] sv-body">

        {/* ── Notifications ── */}
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[100] flex flex-col gap-2 pointer-events-none">
          {showSuccess && <SuccessMessage success_message={success_message} />}
          {showFail && <FailMessage fail_message={fail_message} />}
        </div>

        {/* ═══════════════ STICKY HEADER ═══════════════ */}
        <header className={`sticky top-0 z-50 transition-all duration-300 ${
          scrolled
            ? "bg-[#f8f5f0]/95 backdrop-blur-md shadow-[0_2px_20px_rgba(0,0,0,.08)] border-b border-gray-200"
            : "bg-[#f8f5f0] border-b border-gray-200"
        }`}>
          {/* Red top rule */}
          <div className="h-[3px] bg-red-600" />
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between h-14 gap-4">
              {/* Back */}
              <button
                onClick={() => navigate("/songs")}
                className="flex items-center gap-2 text-gray-500 hover:text-red-700 text-sm font-medium transition-colors shrink-0"
              >
                <ArrowLeft size={16} />
                <span className="hidden sm:inline">Library</span>
              </button>

              {/* Song title — center */}
              <div className="flex-1 flex items-center justify-center gap-3 min-w-0">
                <img src={logo} alt="InotaVault" className="h-6 w-auto shrink-0 hidden md:block" />
                <span className="hidden md:block w-px h-4 bg-gray-300" />
                <h1 className="sv-display text-sm sm:text-base font-bold text-gray-900 truncate">
                  {song.name}
                </h1>
              </div>

              {/* Category badge */}
              {song.category && (
                <div className="shrink-0 hidden sm:flex items-center px-3 py-1 bg-red-50 border border-red-100 text-red-600 text-[10px] font-bold uppercase tracking-[.15em]">
                  {song.category}
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">

            {/* ═══════════════ MEDIA PLAYER (Single persistent tree so playback never stops) ═══════════════ */}
            <div className={`${isSplit ? "lg:col-span-12" : "lg:col-span-8 lg:order-1"} sv-fade-1`}>
              <div className="bg-gray-950 overflow-hidden shadow-[0_24px_60px_rgba(0,0,0,.22)]">

                {/* Tab bar */}
                {(hasTabs || hasPdf) && (
                  <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-3 pb-2 border-b border-white/10">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {hasPdf && (
                        <button
                          onClick={() => setActiveTab("pdf")}
                          className={`flex items-center gap-1.5 px-4 py-2 text-[11px] font-semibold uppercase tracking-wider transition-all ${activeTab === "pdf" ? "tab-active" : "tab-inactive"}`}
                        >
                          <Music size={12} /> Sheet
                        </button>
                      )}
                      {hasVideo && activeTab === "pdf" && (
                        <span
                          className="hidden sm:inline-flex items-center text-red-400 px-0.5 sv-arrow-nudge"
                          aria-hidden="true"
                        >
                          <ArrowRight size={14} />
                        </span>
                      )}
                      {canSplit && (
                        <button
                          onClick={() => setActiveTab("split")}
                          className={`flex items-center gap-1.5 px-4 py-2 text-[11px] font-semibold uppercase tracking-wider transition-all ${
                            activeTab === "split"
                              ? "tab-active"
                              : activeTab === "pdf"
                                ? "bg-red-600/20 text-red-200 border border-red-500/70 hover:bg-red-600 hover:text-white sv-video-cta"
                                : "tab-inactive"
                          }`}
                          title="Play video and read sheet music side by side"
                        >
                          <Columns2 size={12} /> Play + Sheet
                        </button>
                      )}
                      {hasVideo && (
                        <button
                          onClick={() => setActiveTab("video")}
                          className={`relative flex items-center gap-1.5 px-4 py-2 text-[11px] font-semibold uppercase tracking-wider transition-all ${
                            activeTab === "video"
                              ? "tab-active"
                              : activeTab === "pdf"
                                ? "bg-white/15 text-white border border-red-400/60 hover:bg-red-600 hover:border-red-600"
                                : "tab-inactive"
                          }`}
                        >
                          {activeTab === "pdf" && (
                            <span className="relative flex h-2 w-2 mr-0.5">
                              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75" />
                              <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500" />
                            </span>
                          )}
                          <Film size={12} /> Video
                        </button>
                      )}
                      {hasAudio && (
                        <button
                          onClick={() => setActiveTab("audio")}
                          className={`flex items-center gap-1.5 px-4 py-2 text-[11px] font-semibold uppercase tracking-wider transition-all ${activeTab === "audio" ? "tab-active" : "tab-inactive"}`}
                        >
                          <Headphones size={12} /> Audio
                        </button>
                      )}
                    </div>

                    {hasPdf && (
                      <a
                        href={song.pdf_sheet}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1.5 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-white/75 hover:text-white border border-white/15 hover:border-white/35 transition-all"
                        title="Open sheet PDF in a new tab"
                      >
                        <ExternalLink size={11} /> Pop Out Sheet
                      </a>
                    )}
                  </div>
                )}

                {/* High-visibility Video Callout Strip when user lands on Sheet */}
                {hasVideo && activeTab === "pdf" && (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-2.5 bg-gradient-to-r from-red-950/90 via-gray-950 to-gray-950 border-b border-red-500/30">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-red-600 text-white">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-500 opacity-40" />
                        <Play size={12} className="relative fill-white ml-0.5" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-[11px] font-bold uppercase tracking-[.12em] text-white flex items-center gap-1.5">
                          Video Available
                          <ArrowRight size={13} className="text-red-400 sv-arrow-nudge shrink-0" />
                        </p>
                        <p className="text-[11px] text-white/70 truncate">
                          Listen &amp; watch alongside this sheet without losing your place.
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {canSplit && (
                        <button
                          onClick={() => setActiveTab("split")}
                          className="flex items-center gap-1.5 px-3.5 py-1.5 bg-red-600 hover:bg-red-700 text-white text-[11px] font-bold uppercase tracking-wider transition-colors sv-video-cta cursor-pointer"
                        >
                          <Columns2 size={12} /> Play + Sheet
                        </button>
                      )}
                      <button
                        onClick={() => setActiveTab("video")}
                        className="flex items-center gap-1.5 px-3.5 py-1.5 bg-white/10 hover:bg-white/20 border border-white/25 text-white text-[11px] font-bold uppercase tracking-wider transition-colors cursor-pointer"
                      >
                        <Film size={12} /> Watch Video
                      </button>
                    </div>
                  </div>
                )}

                {/* Viewer container */}
                <div className={isSplit ? "grid grid-cols-1 lg:grid-cols-12 bg-gray-950" : "relative bg-black"}>

                  {/* Persistent Video Player (kept mounted in 1x1 box when hidden so YouTube keeps playing) */}
                  {hasVideo && (
                    <div
                      className={
                        isSplit
                          ? "lg:col-span-5 lg:order-2 flex flex-col bg-gray-950 border-t lg:border-t-0 lg:border-l border-gray-800"
                          : showVideoPane
                            ? "aspect-video bg-black w-full"
                            : "fixed bottom-0 left-0 w-px h-px overflow-hidden opacity-0 pointer-events-none"
                      }
                      aria-hidden={!showVideoPane}
                    >
                      <div className={isSplit ? "aspect-video w-full bg-black shrink-0" : "w-full h-full"}>
                        {song.video_file ? (
                          <video controls src={song.video_file} className="w-full h-full" />
                        ) : youtubeEmbedUrl ? (
                          <iframe
                            src={youtubeEmbedUrl}
                            className="w-full h-full"
                            title={`${song.name} video`}
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                            allowFullScreen
                          />
                        ) : null}
                      </div>

                      {isSplit && (
                        <div className="px-4 py-3.5 border-t border-white/10 bg-gray-950 text-white/80 space-y-3 flex-1 flex flex-col justify-between">
                          <div>
                            <p className="text-[10px] font-bold uppercase tracking-[.2em] text-red-400 mb-1">
                              Simultaneous Practice Mode
                            </p>
                            <p className="text-xs text-white/70 leading-relaxed">
                              Follow the sheet music on the left while the video plays here. Switching to <span className="text-white font-semibold">Sheet</span> keeps playback running.
                            </p>
                          </div>

                          {hasAudio && (
                            <div className="pt-2 border-t border-white/10">
                              <p className="text-[10px] font-bold uppercase tracking-[.16em] text-white/50 mb-1.5 flex items-center gap-1.5">
                                <Headphones size={11} /> Practice Audio
                              </p>
                              <audio controls className="w-full h-9">
                                <source src={song.audio_file} />
                              </audio>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Persistent PDF Sheet Viewer (Sheet comes FIRST on left in split mode) */}
                  {hasPdf && (
                    <div
                      className={
                        isSplit
                          ? "lg:col-span-7 lg:order-1 bg-white h-[72vh] min-h-[520px] max-h-[860px]"
                          : showPdfPane
                            ? "w-full bg-white h-[78vh] min-h-[560px]"
                            : "hidden"
                      }
                    >
                      <iframe
                        src={song.pdf_sheet}
                        className="w-full h-full bg-white"
                        title="Sheet Music PDF"
                      />
                    </div>
                  )}

                  {/* Audio-only View */}
                  {hasAudio && showAudioPane && (
                    <div className="aspect-video w-full flex flex-col items-center justify-center bg-gray-950 p-10 gap-8">
                      <div className="relative">
                        <div className="w-28 h-28 rounded-full bg-gray-800 border-4 border-gray-700 flex items-center justify-center animate-spin" style={{ animationDuration: "4s" }}>
                          <div className="w-8 h-8 rounded-full bg-gray-950 border-2 border-gray-700" />
                        </div>
                        <img src={icon} className="absolute inset-0 m-auto w-6 opacity-40" alt="" />
                      </div>
                      <audio controls className="w-full max-w-sm">
                        <source src={song.audio_file} />
                      </audio>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* ═══════════════ SONG INFO CARD ═══════════════ */}
            <div className={`${isSplit ? "lg:col-span-8" : "lg:col-span-8 lg:order-3"} bg-white border border-gray-100 shadow-sm sv-fade-2`}>

                {/* Title + meta */}
                <div className="px-6 pt-6 pb-5 border-b border-gray-100">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div className="min-w-0">
                      <h2 className="sv-display text-2xl sm:text-3xl font-black text-gray-900 leading-tight mb-2">
                        {song.name}
                      </h2>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                        <span className="text-red-600 font-semibold">{song.artist}</span>
                        {song.category && (
                          <>
                            <span className="text-gray-300">·</span>
                            <span className="text-gray-500">{song.category}</span>
                          </>
                        )}
                        <span className="text-gray-300">·</span>
                        <span className="flex items-center gap-1 text-gray-400">
                          <Eye size={13} /> {song.view_count.toLocaleString()} views
                        </span>
                      </div>
                    </div>

                    {/* Action buttons */}
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button onClick={handleLike} className={`action-btn ${isLiked ? "liked" : ""}`}>
                        <Heart size={14} fill={isLiked ? "currentColor" : "none"} />
                        <span>{likes}</span>
                      </button>

                      <button
                        onClick={() => setActiveComments(!active_comments)}
                        className={`action-btn ${active_comments ? "liked" : ""}`}
                      >
                        <MessageSquare size={14} />
                        <span>{comments.length}</span>
                        <span className="hidden sm:inline">Comments</span>
                      </button>

                      {song.pdf_sheet && (
                        <a href={song.pdf_sheet} download className="action-btn primary">
                          <Download size={14} />
                          <span className="hidden sm:inline">Sheet</span>
                        </a>
                      )}

                      <button onClick={handleShare} className="action-btn">
                        <Share2 size={14} />
                        <span className="hidden sm:inline">Share</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Description / Comments toggle area */}
                <div className="px-6 py-5">
                  {active_comments ? (
                    <CommentsSection songId={song.id} />
                  ) : (
                    <div>
                      <p className="text-[10px] font-bold text-gray-400 uppercase tracking-[.2em] mb-3">About this song</p>
                      <p className="text-gray-600 leading-relaxed whitespace-pre-line sv-body text-sm">
                        {song.description || "No description has been provided for this song."}
                      </p>
                    </div>
                  )}
                </div>
            </div>

            {/* ═══════════════ RIGHT / ASIDE ═══════════════ */}
            <aside className={`${isSplit ? "lg:col-span-4" : "lg:col-span-4 lg:order-2 lg:row-span-2"} sv-fade-3`}>
              <div className="bg-white border border-gray-100 shadow-sm sticky top-[71px]">

                {/* Aside header */}
                <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-[.2em] flex items-center gap-1">
                      {relatedPoweredBy === "groq" && <Sparkles size={10} className="text-red-500" />}
                      Recommended Next
                    </p>
                    <h3 className="sv-display text-lg font-bold text-gray-900 leading-tight">Similar Songs</h3>
                  </div>
                  {song.category && (
                    <span className="text-[9px] bg-red-50 text-red-600 border border-red-100 px-2 py-1 font-bold uppercase tracking-wider shrink-0">
                      {song.category}
                    </span>
                  )}
                </div>

                {/* Related list */}
                <div className="divide-y divide-gray-50">
                  {relatedSongs.length === 0 && (
                    <p className="px-5 py-8 text-sm text-gray-400 text-center sv-body italic">No related songs found.</p>
                  )}
                  {relatedSongs.map((s, idx) => (
                    <div
                      key={s.id}
                      onClick={() => navigate(getSongPath(s))}
                      className="related-card flex items-center gap-4 px-5 py-4 cursor-pointer hover:bg-gray-50 transition-colors group"
                    >
                      {/* Thumbnail placeholder */}
                      <div className="w-14 h-14 shrink-0 bg-gray-100 flex items-center justify-center relative overflow-hidden">
                        <div className="text-gray-300 group-hover:scale-110 transition-transform duration-300">
                          {s.video_file ? <Film size={22} /> : s.pdf_sheet ? <Music size={22} /> : <Headphones size={22} />}
                        </div>
                        {/* Index */}
                        <span className="absolute top-0.5 left-1 sv-display text-[10px] font-black text-gray-300 leading-none">
                          {String(idx + 1).padStart(2, "0")}
                        </span>
                      </div>

                      <div className="flex-1 min-w-0">
                        <p className="related-title sv-display text-sm font-bold text-gray-900 line-clamp-1 transition-colors duration-200">
                          {s.name}
                        </p>
                        <p className="text-[11px] text-gray-500 font-medium mt-0.5 truncate">{s.artist}</p>
                        {s.reason && (
                          <p className="text-[10px] text-red-600/80 mt-0.5 line-clamp-1">{s.reason}</p>
                        )}
                        <p className="text-[10px] text-gray-400 mt-0.5 flex items-center gap-1">
                          <Eye size={10} /> {s.view_count.toLocaleString()}
                        </p>
                      </div>

                      <ChevronRight size={14} className="text-gray-300 group-hover:text-red-500 group-hover:translate-x-1 transition-all duration-200 shrink-0" />
                    </div>
                  ))}
                </div>
              </div>
            </aside>

          </div>
        </main>
      </div>
    </>
  );
}