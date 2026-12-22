import { z } from "zod";
import { HOSTED_URL } from "../shared/hosted";
import { policyAnalysisSchema } from "../shared/schema";
import type { Source } from "../shared/rag";
import type { ChatTurn } from "../shared/types";
import { LlmError } from "./llm";

const TIMEOUT_MS = 90_000;
const policyReply = z.object({ analysis: policyAnalysisSchema, via: z.string() });
const askReply = z.object({ answer: z.string().min(1), via: z.string() });
const errorReply = z.object({ error: z.string().max(300) });

async function call<T>(body: object, schema: z.ZodType<T>): Promise<T> {
  let res: Response;
  try {
    res = await fetch(HOSTED_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      credentials: "omit",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new LlmError("The shared AI service could not be reached");
  }
  const json: unknown = await res.json().catch(() => null);
  if (!res.ok) throw new LlmError(errorReply.safeParse(json).data?.error ?? `The shared AI service returned error ${res.status}`);
  const parsed = schema.safeParse(json);
  if (!parsed.success) throw new LlmError("The shared AI service returned an unusable answer");
  return parsed.data;
}

export const analyzeHosted = (text: string, links: string[]) => call({ task: "policy", text, links }, policyReply);

export const askHosted = (question: string, history: ChatTurn[], sources: Source[]) =>
  call({ task: "ask", question, history, sources }, askReply);
