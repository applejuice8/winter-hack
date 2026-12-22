// Holds the shared AI key, so that it is never inside the extension, where anyone could read it.
// It does two fixed jobs with our own prompts and model. It is not a general AI proxy.
// Nothing from a request is logged or stored.
import type { IncomingMessage, ServerResponse } from "node:http";
import { z } from "zod";
import { analyzePolicy, answerQuestion, configuredProviders, LlmError } from "../src/background/llm";
import { chatPartsSchema, DEFAULT_SETTINGS } from "../src/shared/schema";
import type { Settings } from "../src/shared/types";

const MAX_BYTES = 400_000;
const WINDOW_MS = 10 * 60_000;
const MAX_PER_WINDOW = 30;

const requestSchema = z.discriminatedUnion("task", [
  z.object({ task: z.literal("policy"), text: z.string().min(200).max(60_000), links: z.array(z.string().max(300)).max(2000) }),
  z.object({ task: z.literal("ask"), ...chatPartsSchema.shape }),
]);

function settingsFrom(env: NodeJS.ProcessEnv): Settings {
  return {
    openai: { apiKey: env.OPENAI_API_KEY ?? "", model: env.OPENAI_MODEL || DEFAULT_SETTINGS.openai.model },
    openrouter: { apiKey: env.OPENROUTER_API_KEY ?? "", model: env.OPENROUTER_MODEL || DEFAULT_SETTINGS.openrouter.model },
  };
}

// Vercel may run several copies, each with its own count, so this only slows abuse down.
// The spending limit on the key itself is what really caps the cost.
const recent = new Map<string, number[]>();
function limited(ip: string, now: number): boolean {
  if (recent.size > 5000) recent.clear();
  const times = (recent.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (times.length >= MAX_PER_WINDOW) return true;
  recent.set(ip, [...times, now]);
  return false;
}

async function readBody(req: IncomingMessage): Promise<string | null> {
  const parts: Buffer[] = [];
  let size = 0;
  for await (const part of req as AsyncIterable<Buffer>) {
    size += part.length;
    if (size > MAX_BYTES) return null;
    parts.push(part);
  }
  return Buffer.concat(parts).toString("utf8");
}

function parse(body: string) {
  try {
    return requestSchema.safeParse(JSON.parse(body)).data ?? null;
  } catch {
    return null;
  }
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  // No CORS headers on purpose: the extension does not need them, and other websites are kept out.
  const reply = (status: number, body: object) => {
    res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" }).end(JSON.stringify(body));
  };
  if (req.method !== "POST" || !req.headers["content-type"]?.startsWith("application/json")) return reply(405, { error: "Not supported" });

  // Vercel sets x-real-ip itself, so a client cannot fake it there.
  const ip = String(req.headers["x-real-ip"] ?? req.socket.remoteAddress ?? "unknown");
  if (limited(ip, Date.now())) return reply(429, { error: "Too many requests to the shared AI service. Try again in a few minutes" });

  const body = await readBody(req);
  if (body === null) return reply(413, { error: "The policy is too long" });
  const request = parse(body);
  if (!request) return reply(400, { error: "The request was not understood" });

  const settings = settingsFrom(process.env);
  if (!configuredProviders(settings).length) return reply(503, { error: "The shared AI service has no key set up" });
  try {
    const result = request.task === "policy"
      ? await analyzePolicy(settings, request.text, request.links)
      : await answerQuestion(settings, request.question, request.history, request.sources);
    reply(200, { ...result, via: `Shared key: ${result.via}` });
  } catch (error) {
    reply(502, { error: error instanceof LlmError ? error.message : "The shared AI service failed" });
  }
}
