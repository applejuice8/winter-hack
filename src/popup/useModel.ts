import { useCallback, useEffect, useState } from "react";
import { send } from "../shared/messages";
import { loadChoice, loadSettings, saveChoice } from "../shared/settings";
import type { ChatChoice, ModelInfo, ProviderName, Settings } from "../shared/types";

type List = "loading" | { ok: true; models: ModelInfo[] } | { ok: false; message: string };
/** missing: the list loaded and the model is not in it. unchecked: the list could not be loaded. */
export type ModelStatus = "checking" | "ok" | "missing" | "unchecked";

/** The saved choice if its provider still has a key, otherwise OpenAI, otherwise OpenRouter. */
function startingChoice(settings: Settings, saved: ChatChoice | null): ChatChoice | null {
  if (saved && settings[saved.provider].apiKey) return saved;
  const provider = (["openai", "openrouter"] as const).find((p) => settings[p].apiKey);
  return provider ? { provider, model: settings[provider].model } : null;
}

/** The lists are only fetched once `wanted` is true, so a popup that never opens the Ask tab makes no extra request. */
export function useModel(wanted: boolean) {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [choice, setChoice] = useState<ChatChoice | null>(null);
  const [lists, setLists] = useState<Partial<Record<ProviderName, List>>>({});

  useEffect(() => {
    void Promise.all([loadSettings(), loadChoice()]).then(([s, saved]) => {
      setSettings(s);
      setChoice(startingChoice(s, saved));
    });
  }, []);

  const provider = choice?.provider;
  const list = provider ? lists[provider] : undefined;
  useEffect(() => {
    if (!wanted || !provider || list !== undefined) return;
    setLists((l) => ({ ...l, [provider]: "loading" }));
    void send({ type: "models/list", provider }).then((reply) => {
      setLists((l) => ({ ...l, [provider]: reply ?? { ok: false, message: "The model list could not be loaded" } }));
    });
  }, [wanted, provider, list]);

  const select = useCallback((next: ChatChoice) => {
    setChoice(next);
    void saveChoice(next);
  }, []);
  const recheck = useCallback(() => {
    if (provider) setLists((l) => ({ ...l, [provider]: undefined }));
  }, [provider]);

  const models = list && list !== "loading" && list.ok ? list.models : null;
  const found = models?.find((m) => m.id === choice?.model) ?? null;
  const status: ModelStatus = !list || list === "loading" ? "checking" : !list.ok ? "unchecked" : found ? "ok" : "missing";
  return {
    /** Null until the settings have loaded. */
    settings,
    hasKey: settings ? Boolean(settings.openai.apiKey || settings.openrouter.apiKey) : null,
    choice, select, recheck, models, found, status,
    problem: list && list !== "loading" && !list.ok ? list.message : null,
  };
}
export type ModelState = ReturnType<typeof useModel>;
