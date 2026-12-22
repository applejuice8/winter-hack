import type { Observed, PolicyAnalysis, PolicyState, TrackerCategory } from "../src/shared/types";

export function observed(companies: Record<string, TrackerCategory> = {}, extra: Partial<Observed> = {}): Observed {
  return {
    host: "www.news.example", site: "news.example", https: true, local: false, otherDomains: [], permissions: [], cookies: null,
    companies: Object.fromEntries(Object.entries(companies).map(([n, category]) => [n, { category, domains: [], requests: 1 }])),
    ...extra,
  };
}
export const unclear = { value: "unclear", quote: null } as const;
/** A policy that triggers no deductions by itself. */
export function analysis(extra: Partial<PolicyAnalysis> = {}): PolicyAnalysis {
  return {
    summary: [], sharesWithThirdParties: unclear, sellsData: unclear, usesAdvertisingTracking: unclear, collectsLocation: unclear,
    dataCollected: [], retention: { summary: "30 days", quote: "kept for thirty days" },
    userRights: [{ right: "Deletion", quote: "you can delete your data" }], optOut: [], ...extra,
  };
}
export const ready = (a: PolicyAnalysis): PolicyState => ({
  status: "ready", result: { url: "https://news.example/privacy", via: "test", analyzedAt: "2026-12-22", dropped: 0, analysis: a },
});

/** Minimal in-memory chrome.storage area with async gaps, so races show up. */
export function fakeArea(initial: Record<string, unknown> = {}) {
  const data: Record<string, unknown> = structuredClone(initial);
  const pause = () => new Promise((r) => setTimeout(r, 1));
  return {
    data,
    get: async (key: string | null) => { await pause(); return structuredClone(key === null ? data : key in data ? { [key]: data[key] } : {}); },
    set: async (items: Record<string, unknown>) => { await pause(); Object.assign(data, structuredClone(items)); },
    remove: async (k: string | string[]) => { for (const key of [k].flat()) delete data[key]; },
  };
}
