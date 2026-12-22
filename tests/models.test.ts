import { afterEach, expect, test, vi } from "vitest";
import { answerQuestion } from "../src/background/llm";
import { listModels } from "../src/background/models";
import { parseOpenAiModels, parseOpenRouterModels, priceText } from "../src/shared/models";
import type { Settings } from "../src/shared/types";

const settings = (openai: string, openrouter: string): Settings => ({ openai: { apiKey: openai, model: "gpt-6-luna" }, openrouter: { apiKey: openrouter, model: "openai/gpt-6-luna" } });
afterEach(() => vi.unstubAllGlobals());

test("OpenAI's list is cut to text models, hides dated copies, and adds prices from the table", () => {
  const ids = ["gpt-6-luna", "gpt-4o", "gpt-4o-2024-08-06", "gpt-4o-audio-preview", "text-embedding-3-small", "whisper-1", "gpt-image-2", "gpt-9-new", "o3-mini-2025-01-31", "gpt-realtime"];
  const models = parseOpenAiModels({ data: ids.map((id) => ({ id })) })!;
  expect(models.map((m) => m.id)).toEqual(["gpt-6-luna", "gpt-4o", "gpt-9-new", "o3-mini-2025-01-31"]);
  expect(models[0]).toMatchObject({ inputPerM: 0.1, outputPerM: 0.5 });
  expect(models.find((m) => m.id === "gpt-9-new")).toMatchObject({ inputPerM: null, outputPerM: null });
  expect(parseOpenAiModels({ nope: 1 })).toBeNull();
});

test("OpenRouter prices per token become dollars per 1M tokens, and variable prices are unknown", () => {
  const text = { input_modalities: ["text"], output_modalities: ["text"] };
  const models = parseOpenRouterModels({
    data: [
      { id: "a/big", name: "Big", architecture: text, pricing: { prompt: "0.000002", completion: "0.00001" } },
      { id: "b/free:free", architecture: text, pricing: { prompt: "0", completion: "0" } },
      { id: "openrouter/auto", architecture: text, pricing: { prompt: "-1", completion: "-1" } },
      { id: "c/image-only", architecture: { input_modalities: ["text"], output_modalities: ["image"] }, pricing: { prompt: "0.000001", completion: "0.000001" } },
    ],
  })!;
  expect(models.map((m) => m.id)).toEqual(["b/free:free", "a/big", "openrouter/auto"]);
  expect(models[1]).toMatchObject({ inputPerM: 2, outputPerM: 10, name: "Big" });
});

test("prices read as people write them", () => {
  expect(priceText({ inputPerM: 0.1, outputPerM: 0.5 })).toBe("$0.10 in / $0.50 out per 1M tokens");
  expect(priceText({ inputPerM: 0.075, outputPerM: 8 })).toBe("$0.075 in / $8.00 out per 1M tokens");
  expect(priceText({ inputPerM: 0, outputPerM: 0 })).toBe("free");
  expect(priceText({ inputPerM: null, outputPerM: null })).toBe("price not listed");
});

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

test("checking models never calls a chat endpoint, so it uses no quota", async () => {
  const f = vi.fn(async (url: string) => (url.endsWith("/models") ? json({ data: [{ id: "gpt-6-luna" }] }) : json({}, 500)));
  vi.stubGlobal("fetch", f);
  expect(await listModels(settings("sk-test-fake", ""), "openai")).toMatchObject({ ok: true });
  expect(f.mock.calls.map(([u]) => u)).toEqual(["https://api.openai.com/v1/models"]);
  expect((f.mock.calls[0] as unknown as [string, RequestInit])[1].method).toBeUndefined();
});

test("a rejected OpenAI key, a rejected OpenRouter key and a missing key are reported", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => json({}, 401)));
  expect(await listModels(settings("sk-test-fake", ""), "openai")).toEqual({ ok: false, message: "OpenAI: key rejected" });
  // OpenRouter lists models without a key, so only its key endpoint can say the key is wrong.
  vi.stubGlobal("fetch", vi.fn(async (url: string) => (url.endsWith("/key") ? json({}, 401) : json({ data: [{ id: "a/b" }] }))));
  expect(await listModels(settings("", "sk-or-test-fake"), "openrouter")).toEqual({ ok: false, message: "OpenRouter: key rejected" });
  expect(await listModels(settings("", ""), "openrouter")).toEqual({ ok: false, message: "No OpenRouter key saved" });
});

test("the model chosen in the Ask tab is tried first, then the other provider", async () => {
  const f = vi.fn(async (url: string, _init?: RequestInit) => (url.includes("openrouter") ? json({ error: 1 }, 429) : json({ choices: [{ message: { content: "ok" } }] })));
  vi.stubGlobal("fetch", f);
  const src = [{ id: "S1", label: "a", text: "b" }];
  const out = await answerQuestion(settings("sk-test-fake", "sk-or-test-fake"), "q", [], src, { provider: "openrouter", model: "anthropic/x" });
  expect(out.via).toBe("OpenAI, gpt-6-luna (OpenRouter: rate limited or out of quota)");
  expect(f.mock.calls.map(([u]) => u)).toEqual(["https://openrouter.ai/api/v1/chat/completions", "https://api.openai.com/v1/chat/completions"]);
  expect(JSON.parse(f.mock.calls[0]![1]!.body as string).model).toBe("anthropic/x");
  // A choice whose provider has no key is ignored.
  const none = await answerQuestion(settings("sk-test-fake", ""), "q", [], src, { provider: "openrouter", model: "anthropic/x" });
  expect(none.via).toBe("OpenAI, gpt-6-luna");
});
