import { afterEach, expect, test, vi } from "vitest";
import { analyzePolicy } from "../src/background/llm";
import type { Settings } from "../src/shared/types";
import { analysis } from "./helpers";

const settings = (openai: string, openrouter: string): Settings => ({ openai: { apiKey: openai, model: "m1" }, openrouter: { apiKey: openrouter, model: "m2" } });
const answer = (content: string) => new Response(JSON.stringify({ choices: [{ message: { content } }] }));
const good = () => answer(JSON.stringify(analysis()));
const mock = (openai: () => Response, openrouter: () => Response = good) => {
  const f = vi.fn(async (url: string) => (url.includes("openai.com") ? openai() : openrouter()));
  vi.stubGlobal("fetch", f);
  return f;
};
afterEach(() => vi.unstubAllGlobals());

test("OpenAI is used first", async () => {
  const f = mock(good);
  expect((await analyzePolicy(settings("sk-test-fake", "sk-or-test-fake"), "t", [])).via).toBe("OpenAI, m1");
  expect(f).toHaveBeenCalledTimes(1);
});

test.each([[429, "rate limited"], [500, "error 500"], [401, "key rejected"]])("HTTP %i falls back to OpenRouter", async (status, why) => {
  mock(() => new Response("", { status }));
  const { via } = await analyzePolicy(settings("sk-test-fake", "sk-or-test-fake"), "t", []);
  expect(via).toContain("OpenRouter, m2");
  expect(via).toContain(why);
});

test("network error and missing key fall back", async () => {
  mock(() => { throw new TypeError("offline"); });
  expect((await analyzePolicy(settings("sk-test-fake", "sk-or-test-fake"), "t", [])).via).toContain("OpenRouter");
  const f = mock(good);
  expect((await analyzePolicy(settings("", "sk-or-test-fake"), "t", [])).via).toBe("OpenRouter, m2");
  expect(f).toHaveBeenCalledTimes(1);
});

test("invalid JSON is retried once", async () => {
  let n = 0;
  const f = mock(() => (n++ ? good() : answer("not json")));
  expect((await analyzePolicy(settings("sk-test-fake", ""), "t", [])).via).toBe("OpenAI, m1");
  expect(f).toHaveBeenCalledTimes(2);
});

test("errors name the provider but never the key", async () => {
  mock(() => new Response("", { status: 401 }), () => new Response("", { status: 402 }));
  const error = await analyzePolicy(settings("sk-test-fake", "sk-or-test-fake"), "t", []).catch((e: Error) => e.message);
  expect(error).toBe("OpenAI: key rejected. OpenRouter: account has no credit");
});
