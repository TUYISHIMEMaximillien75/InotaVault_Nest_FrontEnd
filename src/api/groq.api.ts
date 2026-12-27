import api from "./axios";

export type GroqKeySlot = "primary" | "backup";

export interface ModelUsageEntry {
  requests: number;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  rateLimitHits: number;
  remainingTokens: number | null;
  limitTokens: number | null;
  remainingRequests: number | null;
  limitRequests: number | null;
  resetTokensRaw: string | null;
  resetAt: string | null;
  lastError: string | null;
  lastUsedAt: string | null;
}

export interface GroqSlotStatus {
  slot: GroqKeySlot;
  configured: boolean;
  maskedKey: string;
  isActive: boolean;
  requestsCount: number;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  rateLimitHits: number;
  remainingTokens: number | null;
  limitTokens: number | null;
  remainingRequests: number | null;
  limitRequests: number | null;
  resetTokensRaw: string | null;
  resetAt: string | null;
  lastStatusCode: number | null;
  lastModel: string | null;
  lastError: string | null;
  lastUsedAt: string | null;
  modelUsage: Record<string, ModelUsageEntry>;
}

export interface GroqStatusResponse {
  activeSlot: GroqKeySlot;
  configuredModel: string;
  fallbackModel: string;
  totalFailovers: number;
  slots: GroqSlotStatus[];
}

export interface GroqTestResponse {
  ok: boolean;
  slot: GroqKeySlot;
  statusCode?: number;
  model?: string;
  message: string;
  status?: GroqStatusResponse;
}

export const getGroqStatus = () =>
  api.get<GroqStatusResponse>("/admin/groq/status");

export const swapGroqKey = (slot?: GroqKeySlot) =>
  api.patch<GroqStatusResponse>("/admin/groq/swap", slot ? { slot } : {});

export const testGroqKey = (slot: GroqKeySlot) =>
  api.post<GroqTestResponse>("/admin/groq/test", { slot });

export const resetGroqUsage = (slot?: GroqKeySlot) =>
  api.post<GroqStatusResponse>("/admin/groq/reset-usage", slot ? { slot } : {});
