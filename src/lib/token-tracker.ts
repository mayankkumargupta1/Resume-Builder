import crypto from "crypto";
import { insertTokenUsageLog } from "./db";

export type TokenOperation = "curate_resume" | "analyze_job" | "parse_cv" | "other";

export interface TokenUsageRecord {
  id: string;
  operation: TokenOperation;
  provider: string;
  model: string;
  promptTokens: number;
  completionTokens: number;
  cachedTokens: number;
  reasoningTokens: number;
  totalTokens: number;
  estimated: boolean;
  costUsd: number | null;
  status: "success" | "error";
  durationMs: number;
}

export interface TokenTrackingContext {
  userId?: string | null;
  operation?: TokenOperation;
  generationId?: string | null;
  draftId?: string | null;
  targetUserId?: string | null;
  onUsage?: (record: TokenUsageRecord) => void;
}

export interface TokenUsageRunSummary {
  calls: number;
  promptTokens: number;
  completionTokens: number;
  cachedTokens: number;
  reasoningTokens: number;
  totalTokens: number;
  estimatedCalls: number;
  costUsd: number;
  models: string[];
  records: TokenUsageRecord[];
}

export function detectProviderName(providerHint: string, baseUrl?: string): string {
  const url = (baseUrl || "").toLowerCase();
  if (url.includes("openrouter.ai")) return "openrouter";
  if (url.includes("workers.dev") || url.includes("cloudflare")) return "cloudflare";
  if (url.includes("deepseek.com")) return "deepseek";
  if (url.includes("api.openai.com")) return "openai";
  if (url.includes("anthropic.com")) return "anthropic";
  if (url.includes("11434")) return "ollama";
  return providerHint || "gateway";
}

function estimateTokensFromChars(chars: number): number {
  if (chars <= 0) return 0;
  return Math.max(1, Math.ceil(chars / 4));
}

export interface ExtractedUsage {
  promptTokens: number;
  completionTokens: number;
  cachedTokens: number;
  reasoningTokens: number;
  totalTokens: number;
  estimated: boolean;
  costUsd: number | null;
}

export function extractOpenAIUsage(data: any, promptChars: number, completionChars: number): ExtractedUsage {
  const usage = data?.usage ?? data?.result?.usage;
  if (usage && typeof usage === "object") {
    const prompt = Number(usage.prompt_tokens ?? usage.input_tokens ?? 0) || 0;
    const completion = Number(usage.completion_tokens ?? usage.output_tokens ?? 0) || 0;
    const cached =
      Number(usage.prompt_tokens_details?.cached_tokens ?? usage.input_tokens_details?.cached_tokens ?? 0) || 0;
    const reasoning =
      Number(usage.completion_tokens_details?.reasoning_tokens ?? usage.output_tokens_details?.reasoning_tokens ?? 0) ||
      0;
    const reportedTotal = Number(usage.total_tokens ?? 0) || 0;
    const total = Math.max(reportedTotal, prompt + completion);
    const costUsd = typeof usage.cost === "number" && Number.isFinite(usage.cost) ? usage.cost : null;

    if (total > 0) {
      return {
        promptTokens: prompt,
        completionTokens: completion,
        cachedTokens: cached,
        reasoningTokens: reasoning,
        totalTokens: total,
        estimated: false,
        costUsd,
      };
    }
  }

  const promptTokens = estimateTokensFromChars(promptChars);
  const completionTokens = estimateTokensFromChars(completionChars);
  return {
    promptTokens,
    completionTokens,
    cachedTokens: 0,
    reasoningTokens: 0,
    totalTokens: promptTokens + completionTokens,
    estimated: true,
    costUsd: null,
  };
}

export function extractAnthropicUsage(data: any, promptChars: number, completionChars: number): ExtractedUsage {
  const usage = data?.usage;
  if (usage && typeof usage === "object") {
    const baseInput = Number(usage.input_tokens ?? 0) || 0;
    const cacheCreate = Number(usage.cache_creation_input_tokens ?? 0) || 0;
    const cacheRead = Number(usage.cache_read_input_tokens ?? 0) || 0;
    const promptTokens = baseInput + cacheCreate + cacheRead;
    const completionTokens = Number(usage.output_tokens ?? 0) || 0;
    const totalTokens = promptTokens + completionTokens;
    if (totalTokens > 0) {
      return {
        promptTokens,
        completionTokens,
        cachedTokens: cacheRead,
        reasoningTokens: 0,
        totalTokens,
        estimated: false,
        costUsd: null,
      };
    }
  }

  const promptTokens = estimateTokensFromChars(promptChars);
  const completionTokens = estimateTokensFromChars(completionChars);
  return {
    promptTokens,
    completionTokens,
    cachedTokens: 0,
    reasoningTokens: 0,
    totalTokens: promptTokens + completionTokens,
    estimated: true,
    costUsd: null,
  };
}

export function extractOllamaUsage(data: any, promptChars: number, completionChars: number): ExtractedUsage {
  const hasPrompt = typeof data?.prompt_eval_count === "number";
  const hasEval = typeof data?.eval_count === "number";
  if (hasPrompt || hasEval) {
    const promptTokens = Number(data?.prompt_eval_count ?? 0) || 0;
    const completionTokens = Number(data?.eval_count ?? 0) || 0;
    const totalTokens = promptTokens + completionTokens;
    if (totalTokens > 0) {
      return {
        promptTokens,
        completionTokens,
        cachedTokens: 0,
        reasoningTokens: 0,
        totalTokens,
        estimated: false,
        costUsd: null,
      };
    }
  }

  const promptTokens = estimateTokensFromChars(promptChars);
  const completionTokens = estimateTokensFromChars(completionChars);
  return {
    promptTokens,
    completionTokens,
    cachedTokens: 0,
    reasoningTokens: 0,
    totalTokens: promptTokens + completionTokens,
    estimated: true,
    costUsd: null,
  };
}

export async function recordTokenUsage(
  ctx: TokenTrackingContext | undefined,
  params: {
    operation?: TokenOperation;
    provider: string;
    model: string;
    usage: ExtractedUsage;
    status?: "success" | "error";
    durationMs: number;
    metadata?: Record<string, unknown>;
  }
): Promise<TokenUsageRecord> {
  const id = `tok_${crypto.randomBytes(8).toString("hex")}`;
  const operation = params.operation ?? ctx?.operation ?? "other";
  const record: TokenUsageRecord = {
    id,
    operation,
    provider: params.provider,
    model: params.model,
    promptTokens: params.usage.promptTokens,
    completionTokens: params.usage.completionTokens,
    cachedTokens: params.usage.cachedTokens,
    reasoningTokens: params.usage.reasoningTokens,
    totalTokens: params.usage.totalTokens,
    estimated: params.usage.estimated,
    costUsd: params.usage.costUsd,
    status: params.status ?? "success",
    durationMs: params.durationMs,
  };

  try {
    await insertTokenUsageLog({
      id,
      userId: ctx?.userId ?? null,
      operation,
      provider: params.provider,
      model: params.model,
      promptTokens: params.usage.promptTokens,
      completionTokens: params.usage.completionTokens,
      cachedTokens: params.usage.cachedTokens,
      reasoningTokens: params.usage.reasoningTokens,
      totalTokens: params.usage.totalTokens,
      estimated: params.usage.estimated,
      costUsd: params.usage.costUsd,
      status: record.status,
      durationMs: params.durationMs,
      generationId: ctx?.generationId ?? null,
      draftId: ctx?.draftId ?? null,
      targetUserId: ctx?.targetUserId ?? null,
      metadata: params.metadata,
    });
  } catch (err) {
    console.error("Failed to persist token usage log:", err);
  }

  ctx?.onUsage?.(record);
  return record;
}

export function summarizeTokenUsage(records: TokenUsageRecord[]): TokenUsageRunSummary {
  const models = Array.from(new Set(records.map((r) => r.model).filter(Boolean)));
  return {
    calls: records.length,
    promptTokens: records.reduce((acc, r) => acc + r.promptTokens, 0),
    completionTokens: records.reduce((acc, r) => acc + r.completionTokens, 0),
    cachedTokens: records.reduce((acc, r) => acc + r.cachedTokens, 0),
    reasoningTokens: records.reduce((acc, r) => acc + r.reasoningTokens, 0),
    totalTokens: records.reduce((acc, r) => acc + r.totalTokens, 0),
    estimatedCalls: records.filter((r) => r.estimated).length,
    costUsd: records.reduce((acc, r) => acc + (r.costUsd ?? 0), 0),
    models,
    records,
  };
}

