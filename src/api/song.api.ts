import api from "./axios";

export const getAllSongs = () =>
  api.get("/allsongs");

export const getSongById = (id: string) =>
  api.get(`/songs/song/${id}`);

export const uploadSong = (data: FormData) => {
  return api.post("/songs/upload", data);
};

export interface DuplicateCandidate {
  id: string;
  slug?: string | null;
  name: string;
  artist: string | null;
  category: string;
  pdf_sheet: string | null;
  external_link: string | null;
  matchScore: number;
  matchType: "exact" | "high" | "possible";
  reason: string;
}

export interface PdfAnalysisResult {
  isMusicNotation: boolean | "uncertain";
  confidence: number;
  notationReason: string;
  isScanned: boolean;
  usedOcr: boolean;
  ocrConfidence: number | null;
  pageCount: number;
  extracted: {
    name: string;
    artist: string;
    album: string;
    category: string;
    description: string;
    releaseDate: string;
    external_link: string;
  };
  duplicates: DuplicateCandidate[];
  categoryReason?: string;
  categoryConfidence?: number;
  descriptionSource?: "ai" | "youtube" | "none";
  poweredBy: "groq" | "heuristic";
  signals: {
    creatorTool: string | null;
    detectedMusicFonts: string[];
    textLength: number;
    ocrPagesProcessed: number;
  };
}

export const analyzeSongPdf = (pdfFile: File) => {
  const form = new FormData();
  form.append("pdf_sheet", pdfFile);
  return api.post<PdfAnalysisResult>("/songs/analyze-pdf", form);
};

export interface YouTubeSearchResult {
  videoId: string;
  title: string;
  channel: string;
  duration: string;
  views: string;
  published: string;
  thumbnail: string;
  url: string;
  descriptionSnippet?: string;
}

export const searchYouTubeVideos = (query: string, artist?: string, limit = 5) =>
  api.get<{ query: string; results: YouTubeSearchResult[] }>(
    "/songs/youtube-search",
    {
      params: {
        query,
        limit,
        ...(artist ? { artist } : {}),
      },
    }
  );

export const getYouTubeVideoDescription = (videoId: string) =>
  api.get<{ videoId: string; description: string }>(
    "/songs/youtube-description",
    { params: { videoId } }
  );

/**
 * Used inside the repertoire builder to upload a PDF sheet.
 * Creates a minimal Song record (upload_source = 'repertoire') visible in /dashboard/songs.
 */
export const uploadSongForRepertoire = (name: string, pdfFile: File) => {
  const form = new FormData();
  form.append("name", name);
  form.append("pdf_sheet", pdfFile);
  return api.post<{ id: string; pdf_sheet: string; name: string }>("/songs/upload-for-repertoire", form);
};

export const getAllCategories = () =>
  api.get("/songs/categories");

export const searchSong = (query: string) =>{
  return api.get(`/songs/search?query=${query}`);
}
export const searchSongInCategory = (query: string, category: string) =>{
  // console.log("category",category);
  // console.log("query",query);
  return api.get(`/songs/searchincategory?query=${query}&category=${category}`);
}

export const searchInSong = (query: string) =>
  api.get(`/songs/searchinmylibrary?query=${query}`);

export const getSongByUploaderId = async (uploaderId: string) =>{
  return await api.get(`/songs/uploader?uploader_id=${uploaderId}`);
}

export const updateSong = (id: string, data: any) =>
  api.patch(`/songs/song/${id}`, data);

export const deleteSong = (id: string) =>
  api.delete(`/songs/${id}`);
