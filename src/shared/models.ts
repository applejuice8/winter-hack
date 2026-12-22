// Reading the providers' model lists. Pure, so Vitest can test it with saved replies.
import { z } from "zod";
import { OPENAI_PRICES } from "../data/openaiPrices";
import type { ModelInfo } from "./types";

const openAiList = z.object({ data: z.array(z.object({ id: z.string() })) });
const openRouterList = z.object({
  data: z.array(z.object({
    id: z.string(),
    name: z.string().optional(),
    architecture: z.object({ input_modalities: z.array(z.string()), output_modalities: z.array(z.string()) }).optional(),
    pricing: z.object({ prompt: z.string().optional(), completion: z.string().optional() }).optional(),
  })),
});

const NOT_CHAT = /audio|realtime|transcribe|tts|image|search|embedding|moderation|live|diarize|translate|whisper|instruct|codex|cyber|rosalind|healthcare|-law/;
const SNAPSHOT = /-\d{4}-\d{2}-\d{2}$/;

/** Text models only, and dated copies such as gpt-4o-2024-08-06 are hidden when the plain name exists. */
export function parseOpenAiModels(json: unknown): ModelInfo[] | null {
  const parsed = openAiList.safeParse(json);
  if (!parsed.success) return null;
  const ids = new Set(parsed.data.data.map((m) => m.id));
  return parsed.data.data
    .map((m) => m.id)
    .filter((id) => /^(gpt-\d|chatgpt-|chat-latest|o\d)/.test(id) && !NOT_CHAT.test(id))
    .filter((id) => !(SNAPSHOT.test(id) && ids.has(id.replace(SNAPSHOT, ""))))
    .map((id) => ({ id, name: id, inputPerM: OPENAI_PRICES[id]?.[0] ?? null, outputPerM: OPENAI_PRICES[id]?.[1] ?? null }))
    .sort(byPrice);
}

/** OpenRouter quotes dollars per token. A negative price means the cost varies, as with its auto router. */
const perMillion = (price: string | undefined) => {
  const n = Number(price);
  return price === undefined || price === "" || !Number.isFinite(n) || n < 0 ? null : n * 1e6;
};

export function parseOpenRouterModels(json: unknown): ModelInfo[] | null {
  const parsed = openRouterList.safeParse(json);
  if (!parsed.success) return null;
  return parsed.data.data
    .filter((m) => !m.architecture || (m.architecture.input_modalities.includes("text") && m.architecture.output_modalities.includes("text")))
    .map((m) => ({ id: m.id, name: m.name ?? m.id, inputPerM: perMillion(m.pricing?.prompt), outputPerM: perMillion(m.pricing?.completion) }))
    .sort(byPrice);
}

/** Cheapest first, and models without a price last. */
function byPrice(a: ModelInfo, b: ModelInfo): number {
  if ((a.outputPerM === null) !== (b.outputPerM === null)) return a.outputPerM === null ? 1 : -1;
  return (a.outputPerM ?? 0) - (b.outputPerM ?? 0) || a.id.localeCompare(b.id);
}

function usd(n: number): string {
  const text = n.toFixed(3).replace(/0$/, "");
  return text === "0.00" && n > 0 ? "<$0.001" : `$${text}`;
}

export function priceText({ inputPerM, outputPerM }: Pick<ModelInfo, "inputPerM" | "outputPerM">): string {
  if (inputPerM === null || outputPerM === null) return "price not listed";
  if (inputPerM === 0 && outputPerM === 0) return "free";
  return `${usd(inputPerM)} in / ${usd(outputPerM)} out per 1M tokens`;
}
