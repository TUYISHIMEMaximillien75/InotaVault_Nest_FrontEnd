import api from "./axios";

export interface RecommendedSong {
  id: string;
  slug?: string | null;
  name: string;
  artist: string | null;
  category: string;
  album: string | null;
  description: string | null;
  pdf_sheet: string | null;
  audio_file: string | null;
  video_file: string | null;
  external_link: string | null;
  coverImage: string | null;
  likes: number;
  view_count: number;
  downloads_count: number;
  createdAt: string;
  score: number;
  reason: string;
}

export interface RecommendationsResponse {
  songs: RecommendedSong[];
  poweredBy: "groq" | "hybrid";
  strategy: "personalized" | "trending" | "similar";
  generatedAt: string;
  cached: boolean;
}

export const getRecommendations = (limit = 6, refresh = false) =>
  api.get<RecommendationsResponse>(
    `/recommendations?limit=${limit}&refresh=${refresh ? "true" : "false"}`
  );

export const getSimilarRecommendations = (songId: string, limit = 5) =>
  api.get<RecommendationsResponse>(
    `/recommendations/similar/${songId}?limit=${limit}`
  );

export interface ForYouResponse {
  paginatedSong: RecommendedSong[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  poweredBy: "groq" | "hybrid";
  strategy: "personalized" | "trending";
  generatedAt: string;
  cached: boolean;
}

export const getFeedRecommendations = (category = "all", limit = 3, refresh = false) =>
  api.get<RecommendationsResponse>(
    `/recommendations/feed?category=${encodeURIComponent(category)}&limit=${limit}&refresh=${refresh ? "true" : "false"}`
  );

export const getForYouFeed = (category = "all", page = 1, limit = 6, refresh = false) =>
  api.get<ForYouResponse>(
    `/recommendations/for-you?category=${encodeURIComponent(category)}&page=${page}&limit=${limit}&refresh=${refresh ? "true" : "false"}`
  );
