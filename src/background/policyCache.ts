import { z } from "zod";
import demo from "../data/demo-cache.json";
import { policyAnalysisSchema, policyResultSchema } from "../shared/schema";
import type { PolicyResult } from "../shared/types";

const PREFIX = "policy:";
const MAX_AGE_MS = 7 * 86_400_000;
const entrySchema = z.object({ savedAt: z.number(), result: policyResultSchema });

export async function readCache(site: string): Promise<PolicyResult | null> {
  const key = PREFIX + site;
  const entry = entrySchema.safeParse((await chrome.storage.local.get(key))[key]).data;
  return entry && Date.now() - entry.savedAt < MAX_AGE_MS ? entry.result : null;
}

export async function writeCache(site: string, result: PolicyResult): Promise<void> {
  await chrome.storage.local.set({ [PREFIX + site]: { savedAt: Date.now(), result } });
}

async function keys(): Promise<string[]> {
  return Object.keys(await chrome.storage.local.get(null)).filter((k) => k.startsWith(PREFIX));
}

export async function countCache(): Promise<number> {
  return (await keys()).length;
}

export async function clearCache(): Promise<number> {
  await chrome.storage.local.remove(await keys());
  return 0;
}

const bundled = z.record(
  z.string(),
  z.object({ url: z.string(), via: z.string(), analyzedAt: z.string(), analysis: policyAnalysisSchema }),
);

/** Analyses shipped with the extension. Their quotes are still checked against the live policy. */
export function readBundled(site: string) {
  const all = bundled.safeParse(demo).data ?? {};
  return Object.hasOwn(all, site) ? (all[site] ?? null) : null;
}
