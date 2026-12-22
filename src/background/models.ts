import { parseOpenAiModels, parseOpenRouterModels } from "../shared/models";
import type { ModelsReply, ProviderName, Settings } from "../shared/types";
import { LABELS } from "./llm";

const TIMEOUT_MS = 20_000;
const BASE: Record<ProviderName, string> = { openai: "https://api.openai.com/v1", openrouter: "https://openrouter.ai/api/v1" };

async function get(provider: ProviderName, path: string, apiKey: string): Promise<Response | string> {
  try {
    const res = await fetch(`${BASE[provider]}${path}`, { headers: { Authorization: `Bearer ${apiKey}` }, signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (res.status === 401 || res.status === 403) return `${LABELS[provider]}: key rejected`;
    return res.ok ? res : `${LABELS[provider]}: error ${res.status}`;
  } catch {
    return `${LABELS[provider]} could not be reached`;
  }
}

/**
 * Asks the provider which models it offers. Listing models uses no tokens, so it
 * costs nothing against the quota, unlike a test chat. It shows that the key is accepted and
 * that a model exists. It cannot show that the account has credit left.
 */
export async function listModels(settings: Settings, provider: ProviderName): Promise<ModelsReply> {
  const { apiKey } = settings[provider];
  if (!apiKey) return { ok: false, message: `No ${LABELS[provider]} key saved` };
  // OpenRouter lists its models without a key, so its key is checked on its own free endpoint.
  const [list, key] = await Promise.all([get(provider, "/models", apiKey), provider === "openrouter" ? get(provider, "/key", apiKey) : null]);
  if (typeof list === "string") return { ok: false, message: list };
  if (typeof key === "string" && key.includes("key rejected")) return { ok: false, message: key };
  const json: unknown = await list.json().catch(() => null);
  const models = provider === "openai" ? parseOpenAiModels(json) : parseOpenRouterModels(json);
  return models?.length ? { ok: true, models } : { ok: false, message: `${LABELS[provider]} returned no usable model list` };
}
