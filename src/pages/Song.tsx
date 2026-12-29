import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api/api.ts";
import { getForYouFeed } from "../api/recommendations.api.ts";
import icon from "../assets/icon.png";
import NavBar from "../authorizedPages/NavBar.tsx";
import Search_bar from "./Search_bar.tsx";
import { getSongPath } from "../utils/songUrl";
import {
  Eye,
  Heart,
  MessageSquare,
  FileMusic,
  Headphones,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Clock,
  RefreshCw,
  Play,
} from "lucide-react";

interface Song {
  id: string;
  slug?: string | null;
  name: string;
  artist?: string | null;
  pdf_sheet?: string | null;
  video_file?: string | null;
  audio_file?: string | null;
  external_link?: string | null;
  view_count: number;
  likesCount?: number;
  commentsCount?: number;
  category: string;
  reason?: string;
}

type FeedMode = "for-you" | "latest";

function getYoutubeThumbnailUrl(url: string): string | null {
  try {
    const parsed = new URL(url);
    let videoId: string | null = null;
    if (parsed.hostname.includes("youtube.com")) {
      videoId = parsed.searchParams.get("v");
    } else if (parsed.hostname.includes("youtu.be")) {
      videoId = parsed.pathname.replace(/^\//, "").split("/")[0] || null;
    }
    return videoId ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : null;
  } catch {
    return null;
  }
}

export default function Songs() {
  const [songs, setSongs] = useState<Song[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [limit] = useState(6);
  const [likes, setLikes] = useState<Record<string, number>>({});
  const [comments, setComments] = useState<Record<string, number>>({});
  const [filter, setFilter] = useState<string>(() => localStorage.getItem("filter") || "all");
  const [searchOpen, setSearchOpen] = useState<boolean>(() => localStorage.getItem("search_bar") === "on");
  const [feedMode, setFeedMode] = useState<FeedMode>("for-you");
  const [feedMeta, setFeedMeta] = useState<{
    poweredBy: "groq" | "hybrid";
    strategy: "personalized" | "trending";
  } | null>(null);
  const isInitialMount = useRef(true);

  const navigate = useNavigate();

  const fetchSongs = async (pageNumber: number, mode: FeedMode, activeFilter: string, refresh = false) => {
    setLoading(true);
    try {
      let list: Song[] = [];
      if (mode === "for-you") {
        const res = await getForYouFeed(activeFilter, pageNumber, limit, refresh);
        list = res.data.paginatedSong || [];
        setSongs(list);
        setTotalPages(Math.max(1, res.data.totalPages || Math.ceil((res.data.total || 0) / limit)));
        setFeedMeta({
          poweredBy: res.data.poweredBy,
          strategy: res.data.strategy,
        });
      } else {
        const res = await api.get(`/songs/allsong?category=${encodeURIComponent(activeFilter)}&page=${pageNumber}&limit=${limit}`);
        list = res.data.paginatedSong || [];
        setSongs(list);
        setTotalPages(Math.max(1, Math.ceil((res.data.total || 0) / limit)));
        setFeedMeta(null);
      }

      // Use batched counts returned directly from the backend (avoids 12 extra HTTP calls)
      const lMap: Record<string, number> = {};
      const cMap: Record<string, number> = {};
      for (const s of list) {
        if (typeof s.likesCount === "number") lMap[s.id] = s.likesCount;
        if (typeof s.commentsCount === "number") cMap[s.id] = s.commentsCount;
      }
      setLikes(lMap);
      setComments(cMap);
    } catch (error) {
      console.error("Failed to load songs", error);
      // Graceful fallback to chronological listing if For You fails
      if (mode === "for-you") {
        try {
          const fallback = await api.get(`/songs/allsong?category=${encodeURIComponent(activeFilter)}&page=${pageNumber}&limit=${limit}`);
          const list: Song[] = fallback.data.paginatedSong || [];
          setSongs(list);
          setTotalPages(Math.max(1, Math.ceil((fallback.data.total || 0) / limit)));
          setFeedMeta(null);
          const lMap: Record<string, number> = {};
          const cMap: Record<string, number> = {};
          for (const s of list) {
            if (typeof s.likesCount === "number") lMap[s.id] = s.likesCount;
            if (typeof s.commentsCount === "number") cMap[s.id] = s.commentsCount;
          }
          setLikes(lMap);
          setComments(cMap);
        } catch (err) {
          console.error("Fallback song load failed", err);
        }
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // Listen for NavBar filter & search events instead of reloading the entire page
    const onFilterChange = (e: Event) => {
      const next = (e as CustomEvent<string>).detail || localStorage.getItem("filter") || "all";
      setPage(1);
      setFilter(next);
    };
    const onSearchToggle = (e: Event) => {
      const state = (e as CustomEvent<string>).detail;
      setSearchOpen(state === "on");
    };
    window.addEventListener("inotavault:filter-change", onFilterChange);
    window.addEventListener("inotavault:search-toggle", onSearchToggle);
    return () => {
      window.removeEventListener("inotavault:filter-change", onFilterChange);
      window.removeEventListener("inotavault:search-toggle", onSearchToggle);
    };
  }, []);

  useEffect(() => {
    isInitialMount.current = false;
    // Use cached feed on initial mount instead of forcing refresh=true every visit
    void fetchSongs(page, feedMode, filter, false);
  }, [page, feedMode, filter]);

  const handleModeSwitch = (mode: FeedMode) => {
    if (mode === feedMode) return;
    setPage(1);
    setFeedMode(mode);
  };

  const handleRefreshFeed = () => {
    if (page !== 1) {
      setPage(1);
      void fetchSongs(1, "for-you", filter, true);
    } else {
      void fetchSongs(1, "for-you", filter, true);
    }
  };

  /* ── Loading ── */
  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#f8f5f0]">
        <div className="relative flex items-center justify-center mb-6">
          <div className="w-16 h-16 border-[3px] border-gray-200 border-t-red-600 rounded-full animate-spin" />
          <img src={icon} className="absolute w-7 opacity-80" alt="Loading" />
        </div>
        <p className="text-gray-400 text-sm tracking-[.2em] uppercase" style={{ fontFamily: "'DM Sans',sans-serif" }}>
          {feedMode === "for-you" ? "Curating your feed…" : "Loading collection…"}
        </p>
      </div>
    );
  }

  return (
    <>
      <style>{`
        .songs-display { font-family:'Playfair Display',serif; }
        .songs-body    { font-family:'DM Sans',sans-serif; }
        .song-card { transition: transform .35s cubic-bezier(.34,1.4,.64,1), box-shadow .35s ease; }
        .song-card:hover { transform: translateY(-5px); box-shadow: 0 20px 50px rgba(0,0,0,.10); }
        .media-overlay {
          background: linear-gradient(to top, rgba(10,8,5,.85) 0%, rgba(10,8,5,.25) 55%, transparent 100%);
        }
      `}</style>

      <div className="min-h-screen bg-[#f8f5f0] songs-body">
        <NavBar />

        {searchOpen && (
          <div className="bg-white border-b border-gray-200 shadow-sm">
            <Search_bar />
          </div>
        )}

        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">

          {/* ── Page header + Feed switcher ── */}
          <div className="mb-8 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <p className="text-red-600 text-[10px] font-semibold tracking-[.22em] uppercase">InotaVault</p>
                {feedMode === "for-you" && feedMeta?.poweredBy === "groq" && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[9px] font-bold uppercase tracking-[.14em] bg-red-50 text-red-600 border border-red-100">
                    <Sparkles size={9} /> AI Personalized
                  </span>
                )}
              </div>
              <h1 className="songs-display text-4xl sm:text-5xl font-black text-gray-900 leading-tight">
                {filter !== "all" ? (
                  <>
                    {filter}
                    <span className="text-red-600">.</span>
                  </>
                ) : feedMode === "for-you" ? (
                  <>
                    For You<span className="text-red-600">.</span>
                  </>
                ) : (
                  <>
                    Latest<span className="text-red-600">.</span>
                  </>
                )}
              </h1>
              <p className="text-gray-400 text-xs sm:text-sm mt-2">
                {feedMode === "for-you"
                  ? feedMeta?.strategy === "personalized"
                    ? "Ordered around what you view, like, comment on, and save to repertoires."
                    : "Ranked by live community activity across InotaVault. Sign in for your personal feed."
                  : "Showing the newest songs uploaded to the archive."}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              {/* Feed mode switch */}
              <div className="inline-flex border border-gray-200 bg-white p-0.5">
                <button
                  onClick={() => handleModeSwitch("for-you")}
                  className={`flex items-center gap-1.5 px-4 py-2 text-[11px] font-bold uppercase tracking-[.14em] transition-all cursor-pointer ${
                    feedMode === "for-you"
                      ? "bg-red-600 text-white"
                      : "text-gray-500 hover:text-gray-900"
                  }`}
                >
                  <Sparkles size={12} /> For You
                </button>
                <button
                  onClick={() => handleModeSwitch("latest")}
                  className={`flex items-center gap-1.5 px-4 py-2 text-[11px] font-bold uppercase tracking-[.14em] transition-all cursor-pointer ${
                    feedMode === "latest"
                      ? "bg-gray-950 text-white"
                      : "text-gray-500 hover:text-gray-900"
                  }`}
                >
                  <Clock size={12} /> Latest
                </button>
              </div>

              {feedMode === "for-you" && (
                <button
                  onClick={handleRefreshFeed}
                  className="flex items-center gap-1.5 px-3.5 py-2.5 border border-gray-200 bg-white text-[11px] font-bold uppercase tracking-[.14em] text-gray-500 hover:border-red-300 hover:text-red-600 transition-colors cursor-pointer"
                  title="Refresh your For You feed"
                >
                  <RefreshCw size={12} />
                  <span className="hidden sm:inline">Refresh</span>
                </button>
              )}

              <p className="songs-body text-gray-400 text-xs sm:text-sm ml-1">
                Page <strong className="text-gray-700">{page}</strong> / <strong className="text-gray-700">{totalPages}</strong>
              </p>
            </div>
          </div>

          {/* Thin rule */}
          <div className="h-px bg-gray-200 mb-10" />

          {/* ── Song grid (entire feed is personalized in For You mode) ── */}
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {songs.map((song, idx) => (
              <div
                key={song.id}
                onClick={() => navigate(getSongPath(song))}
                className="song-card bg-white border border-gray-100 cursor-pointer overflow-hidden group rounded-none flex flex-col"
              >
                {/* Media area */}
                <div className="aspect-video relative overflow-hidden bg-gray-100">
                  {song.video_file ? (
                    <video
                      src={song.video_file}
                      muted
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                    />
                  ) : song.external_link && getYoutubeThumbnailUrl(song.external_link) ? (
                    <div className="relative w-full h-full bg-gray-900">
                      <img
                        src={getYoutubeThumbnailUrl(song.external_link)!}
                        alt={song.name}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                      <span className="absolute inset-0 flex items-center justify-center pointer-events-none">
                        <span className="w-11 h-11 rounded-full bg-red-600/90 text-white flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
                          <Play size={18} className="ml-0.5 fill-white" />
                        </span>
                      </span>
                    </div>
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center bg-gray-50 gap-3">
                      {song.pdf_sheet ? (
                        <FileMusic size={40} className="text-gray-300" />
                      ) : (
                        <Headphones size={40} className="text-gray-300" />
                      )}
                      <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-[.2em]">
                        {song.pdf_sheet ? "Sheet Music" : "Audio Track"}
                      </span>
                    </div>
                  )}

                  {/* Gradient overlay on photo/video */}
                  {(song.video_file || (song.external_link && getYoutubeThumbnailUrl(song.external_link))) && (
                    <div className="absolute inset-0 media-overlay pointer-events-none" />
                  )}

                  {/* Category badge */}
                  <div className="absolute top-3 left-3 bg-[#f8f5f0] border border-gray-200 px-2.5 py-1 text-[9px] font-bold text-gray-700 uppercase tracking-[.15em]">
                    {song.category}
                  </div>

                  {/* Index number */}
                  <div className="absolute top-3 right-3 songs-display text-white/30 text-2xl font-black leading-none select-none">
                    {String((page - 1) * limit + idx + 1).padStart(2, "0")}
                  </div>
                </div>

                {/* Song info */}
                <div className="p-5 flex-1 flex flex-col">
                  <div className="mb-4">
                    <h2 className="songs-display text-lg font-bold text-gray-900 line-clamp-1 group-hover:text-red-700 transition-colors duration-200">
                      {song.name}
                    </h2>
                    {song.artist && (
                      <p className="text-xs text-gray-400 mt-0.5 truncate">{song.artist}</p>
                    )}
                  </div>

                  {/* Stats row */}
                  <div className="mt-auto pt-4 flex items-center gap-5 border-t border-gray-100">
                    <div className="flex items-center gap-1.5 text-gray-400">
                      <Eye size={13} />
                      <span className="text-xs font-medium">{song.view_count}</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-gray-400">
                      <Heart size={13} />
                      <span className="text-xs font-medium">{likes[song.id] ?? 0}</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-gray-400">
                      <MessageSquare size={13} />
                      <span className="text-xs font-medium">{comments[song.id] ?? 0}</span>
                    </div>

                    <div className="ml-auto text-gray-300 group-hover:text-red-500 group-hover:translate-x-1 transition-all duration-200">
                      <ChevronRight size={16} />
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* ── Pagination ── */}
          <div className="flex items-center justify-center mt-16 gap-3">
            <button
              onClick={() => setPage((p) => p - 1)}
              disabled={page === 1}
              className="flex items-center gap-2 px-5 py-2.5 border border-gray-200 bg-white text-gray-600 text-sm font-medium hover:border-gray-400 hover:text-gray-900 disabled:opacity-30 disabled:cursor-not-allowed transition-all rounded-none"
            >
              <ChevronLeft size={15} /> Prev
            </button>

            <div className="flex items-center gap-1">
              {Array.from({ length: totalPages }, (_, i) => i + 1)
                .filter((n) => n === 1 || n === totalPages || Math.abs(n - page) <= 1)
                .reduce<(number | "…")[]>((acc, n, i, arr) => {
                  if (i > 0 && n - (arr[i - 1] as number) > 1) acc.push("…");
                  acc.push(n);
                  return acc;
                }, [])
                .map((n, i) =>
                  n === "…" ? (
                    <span key={`e${i}`} className="px-2 text-gray-400 text-sm">
                      …
                    </span>
                  ) : (
                    <button
                      key={n}
                      onClick={() => setPage(n as number)}
                      className={`w-9 h-9 text-sm font-semibold transition-all ${
                        page === n
                          ? "bg-red-600 text-white"
                          : "bg-white border border-gray-200 text-gray-600 hover:border-gray-400 hover:text-gray-900"
                      }`}
                    >
                      {n}
                    </button>
                  )
                )}
            </div>

            <button
              onClick={() => setPage((p) => p + 1)}
              disabled={page === totalPages}
              className="flex items-center gap-2 px-5 py-2.5 border border-gray-200 bg-white text-gray-600 text-sm font-medium hover:border-gray-400 hover:text-gray-900 disabled:opacity-30 disabled:cursor-not-allowed transition-all rounded-none"
            >
              Next <ChevronRight size={15} />
            </button>
          </div>
        </main>
      </div>
    </>
  );
}
