import api from "./axios";

import type { SarahPageContextSnapshot } from "../utils/sarahContext";

export interface SarahLink {
  type: "song" | "repertoire" | "page";
  label: string;
  url: string;
  meta: string;
}

export interface SarahChatHistoryItem {
  role: "user" | "assistant";
  content: string;
}

export interface SarahAskResponse {
  logId: string;
  answer: string;
  confidence: number;
  isLowConfidence: boolean;
  lowConfidenceReason: string | null;
  usedKnowledgeTitles: string[];
  suggestedFollowUps: string[];
  links?: SarahLink[];
  usedTools?: string[];
  poweredBy: "groq" | "fallback";
}

export interface SarahKnowledgeEntry {
  id: string;
  title: string;
  category: string;
  content: string;
  isActive: boolean;
  isSystem: boolean;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SarahChatLog {
  id: string;
  sessionId: string | null;
  userId: string | null;
  userName: string | null;
  userEmail: string | null;
  userRole: string;
  pagePath: string | null;
  question: string;
  answer: string;
  confidence: number;
  isLowConfidence: boolean;
  lowConfidenceReason: string | null;
  usedKnowledgeTitles: string[];
  poweredBy: string;
  resolved: boolean;
  resolvedNote: string | null;
  createdAt: string;
}

export interface SarahAdminStats {
  totalQuestions: number;
  lowConfidenceCount: number;
  unresolvedLowConfidence: number;
  totalKnowledge: number;
  activeKnowledge: number;
  avgConfidence: number;
}

export const askSarah = (payload: {
  question: string;
  sessionId?: string;
  pagePath?: string;
  history?: SarahChatHistoryItem[];
  pageContext?: SarahPageContextSnapshot;
}) => api.post<SarahAskResponse>("/sarah-ai/ask", payload);

export const getSarahStats = () =>
  api.get<SarahAdminStats>("/sarah-ai/admin/stats");

export const getSarahKnowledge = () =>
  api.get<SarahKnowledgeEntry[]>("/sarah-ai/admin/knowledge");

export const createSarahKnowledge = (payload: {
  title: string;
  category?: string;
  content: string;
  isActive?: boolean;
  sourceLogId?: string;
}) => api.post<SarahKnowledgeEntry>("/sarah-ai/admin/knowledge", payload);

export const updateSarahKnowledge = (
  id: string,
  payload: {
    title?: string;
    category?: string;
    content?: string;
    isActive?: boolean;
  }
) => api.patch<SarahKnowledgeEntry>(`/sarah-ai/admin/knowledge/${id}`, payload);

export const deleteSarahKnowledge = (id: string) =>
  api.delete(`/sarah-ai/admin/knowledge/${id}`);

export const getSarahLogs = (params: {
  filter?: "all" | "low-confidence" | "unresolved";
  search?: string;
  limit?: number;
}) => api.get<SarahChatLog[]>("/sarah-ai/admin/logs", { params });

export const resolveSarahLog = (
  id: string,
  payload: { resolved: boolean; resolvedNote?: string }
) => api.patch<SarahChatLog>(`/sarah-ai/admin/logs/${id}/resolve`, payload);

export const deleteSarahLog = (id: string) =>
  api.delete(`/sarah-ai/admin/logs/${id}`);
