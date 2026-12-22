import { afterEach, expect, test, vi } from "vitest";
import { answerQuestion, CHAT_PROMPT } from "../src/background/llm";
import { scorePage } from "../src/background/scoring";
import { buildChunks, chunkPolicy, citations, retrieve } from "../src/shared/rag";
import type { Observed, PolicyState, Report, Settings } from "../src/shared/types";
import { analysis, observed, ready } from "./helpers";

const report = (seen: Observed, policy: PolicyState, extra: Partial<Report> = {}): Report => ({
  observed: seen, policy, score: scorePage(seen, policy), problem: null, owner: null, partial: false, policyUrl: null, ...extra,
});
const POLICY = "We collect your email address. We keep logs for thirty days. We never sell your personal data. You can ask us to delete your account at any time. ".repeat(12);

test("a vague question still gets the grade and the biggest deductions", () => {
  const page = observed({ A1: "advertising", A2: "advertising", S1: "analytics" });
  const sources = retrieve(buildChunks(report(page, ready(analysis())), POLICY), "is this unsafe?");
  expect(sources[0]).toMatchObject({ id: "S1", label: "Grade summary" });
  expect(sources.map((s) => s.label)).toContain("Deduction: Advertising companies (2)");
});

test("a specific question finds the matching policy passage", () => {
  const sources = retrieve(buildChunks(report(observed(), ready(analysis())), POLICY), "Can I delete my account?");
  expect(sources.some((s) => s.label === "Privacy policy text" && s.text.includes("delete your account"))).toBe(true);
  expect(sources.length).toBeLessThanOrEqual(9);
});

test("plural and singular words match", () => {
  const page = observed({ A1: "advertising" }, { cookies: { firstParty: 1, thirdParty: 2, longestThirdPartyDays: 400, overOneYear: [{ domain: "ads.example", name: "id", days: 400 }] } });
  const sources = retrieve(buildChunks(report(page, { status: "pending" }), null), "how long does the cookie last?");
  expect(sources.map((s) => s.label)).toContain("Cookies");
});

test("passages never contain the page's host, site or policy address", () => {
  const page = observed({ A1: "advertising" }, { permissions: [{ kind: "location", beforeInteraction: true, atMs: 300 }] });
  const all = buildChunks(report(page, ready(analysis()), { policyUrl: "https://news.example/privacy" }), null).map((c) => `${c.label} ${c.text}`).join(" ");
  expect(all).not.toMatch(/news\.example/);
});

test("policy text is cut at sentence ends with one sentence of overlap", () => {
  const chunks = chunkPolicy(POLICY);
  expect(chunks.length).toBeGreaterThan(1);
  for (const c of chunks) expect(c.text.length).toBeLessThan(1400);
  const lastSentence = chunks[0]!.text.split(/(?<=[.!?])\s+/).at(-1)!;
  expect(chunks[1]!.text.startsWith(lastSentence)).toBe(true);
});

test("citations to passages that were not sent are removed", () => {
  const sources = [{ id: "S1", label: "a", text: "x" }, { id: "S2", label: "b", text: "y" }];
  const { text, cited } = citations("It tracks you [S2]. It sells data [S7]. Both [S1, S9].", sources);
  expect(text).toBe("It tracks you [S2]. It sells data. Both [S1].");
  expect(cited.map((s) => s.id)).toEqual(["S2", "S1"]);
});

const settings = (openai: string, openrouter: string): Settings => ({ openai: { apiKey: openai, model: "m1" }, openrouter: { apiKey: openrouter, model: "m2" } });
const reply = (content: string) => new Response(JSON.stringify({ choices: [{ message: { content } }] }));
const mock = (openai: () => Response) => {
  const f = vi.fn(async (url: string, _init?: RequestInit) => (url.includes("openai.com") ? openai() : reply("from openrouter [S1]")));
  vi.stubGlobal("fetch", f);
  return f;
};
afterEach(() => vi.unstubAllGlobals());
const sources = [{ id: "S1", label: "Grade summary", text: "Grade F." }];

test("questions go to OpenAI first with the sources and recent turns", async () => {
  const f = mock(() => reply("Because of ads [S1]."));
  const out = await answerQuestion(settings("sk-test-fake", "sk-or-test-fake"), "Why?", [{ role: "user", content: "hi" }, { role: "assistant", content: "hello" }], sources);
  expect(out).toEqual({ answer: "Because of ads [S1].", via: "OpenAI, m1" });
  const body = JSON.parse((f.mock.calls[0]![1] as RequestInit).body as string) as { messages: { role: string; content: string }[]; response_format?: unknown };
  expect(body.messages.map((m) => m.role)).toEqual(["system", "user", "assistant", "user"]);
  expect(body.messages[0]!.content).toBe(CHAT_PROMPT);
  expect(body.messages[3]!.content).toContain("[S1] Grade summary\nGrade F.");
  expect(body.response_format).toBeUndefined();
});

test.each([[429, "rate limited"], [500, "error 500"]])("HTTP %i falls back to OpenRouter", async (status, why) => {
  mock(() => new Response("", { status }));
  const out = await answerQuestion(settings("sk-test-fake", "sk-or-test-fake"), "Why?", [], sources);
  expect(out.answer).toBe("from openrouter [S1]");
  expect(out.via).toContain("OpenRouter, m2");
  expect(out.via).toContain(why);
});

test("network error, empty answer and missing key fall back; no key at all fails", async () => {
  mock(() => { throw new TypeError("offline"); });
  expect((await answerQuestion(settings("sk-test-fake", "sk-or-test-fake"), "Why?", [], sources)).via).toContain("OpenRouter");
  mock(() => reply("  "));
  expect((await answerQuestion(settings("sk-test-fake", "sk-or-test-fake"), "Why?", [], sources)).via).toContain("empty answer");
  const f = mock(() => reply("unused"));
  expect((await answerQuestion(settings("", "sk-or-test-fake"), "Why?", [], sources)).via).toBe("OpenRouter, m2");
  expect(f).toHaveBeenCalledTimes(1);
  await expect(answerQuestion(settings("", ""), "Why?", [], sources)).rejects.toThrow("No API key is set");
});
