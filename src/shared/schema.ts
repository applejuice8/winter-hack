import { z } from "zod";
import type { ChatChoice, PolicyAnalysis, Settings } from "./types";

const claim = z.object({ value: z.enum(["yes", "no", "unclear"]), quote: z.string().nullable() });

export const policyAnalysisSchema: z.ZodType<PolicyAnalysis> = z.object({
  summary: z.array(z.string()).transform((s) => s.slice(0, 5)),
  sharesWithThirdParties: claim,
  sellsData: claim,
  usesAdvertisingTracking: claim,
  collectsLocation: claim,
  dataCollected: z.array(z.object({ type: z.string(), quote: z.string() })),
  retention: z.object({ summary: z.string(), quote: z.string().nullable() }),
  userRights: z.array(z.object({ right: z.string(), quote: z.string() })),
  optOut: z.array(z.object({ step: z.string(), quote: z.string(), url: z.string().nullable() })),
});

export const policyResultSchema = z.object({
  url: z.string(),
  via: z.string(),
  analyzedAt: z.string(),
  dropped: z.number(),
  analysis: policyAnalysisSchema,
});

// gpt-4o-mini, the original default, is shut down by OpenAI on 14 January 2027.
export const DEFAULT_SETTINGS: Settings = {
  openai: { apiKey: "", model: "gpt-6-luna" },
  openrouter: { apiKey: "", model: "openai/gpt-6-luna" },
};

const provider = z.object({ apiKey: z.string(), model: z.string().min(1) });
export const settingsSchema: z.ZodType<Settings> = z.object({ openai: provider, openrouter: provider });

const providerName = z.enum(["openai", "openrouter"]);
export const chatChoiceSchema: z.ZodType<ChatChoice> = z.object({ provider: providerName, model: z.string().min(1).max(120) });

const permissionKind = z.enum(["location", "camera", "microphone", "camera and microphone", "notifications"]);

/** What one Ask tab question consists of. The shared server checks the same limits. */
export const chatPartsSchema = z.object({
  question: z.string().trim().min(1).max(500),
  history: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(3000) })).max(8),
  sources: z.array(z.object({ id: z.string().max(8), label: z.string().max(100), text: z.string().max(2000) })).min(1).max(12),
});

export const messageSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("page/permission"), kind: permissionKind, frameWasActive: z.boolean(), atMs: z.number().nonnegative() }),
  z.object({ type: z.literal("page/interacted") }),
  z.object({ type: z.literal("page/policy-link"), url: z.string().nullable() }),
  z.object({ type: z.literal("page/resources"), hosts: z.array(z.string().max(253)).max(500) }),
  z.object({ type: z.literal("report/get"), tabId: z.number() }),
  z.object({
    type: z.literal("policy/analyze"), tabId: z.number(), site: z.string(),
    url: z.string(), text: z.string(), links: z.array(z.string()),
  }),
  z.object({ type: z.literal("policy/missing"), tabId: z.number(), site: z.string() }),
  z.object({ type: z.literal("policy/unreadable"), tabId: z.number(), site: z.string(), url: z.string() }),
  z.object({ type: z.literal("overview/get") }),
  z.object({ type: z.literal("overview/clear") }),
  z.object({ type: z.literal("llm/test"), provider: z.enum(["openai", "openrouter"]) }),
  z.object({
    type: z.literal("chat/ask"),
    choice: chatChoiceSchema.optional(),
    ...chatPartsSchema.shape,
  }),
  z.object({ type: z.literal("models/list"), provider: providerName }),
  z.object({ type: z.literal("cache/count") }),
  z.object({ type: z.literal("cache/clear") }),
]);
