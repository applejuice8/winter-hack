import { beforeEach, describe, expect, it, vi } from "vitest";
import { clearLedger, recordCompany, recordVisit, today, visitOverview } from "./siteLedger";

let store: Record<string, unknown>;
const google = { company: "Google", category: "advertising" } as const;
const meta = { company: "Meta", category: "advertising" } as const;

beforeEach(() => {
  store = {};
  const pause = () => new Promise((resolve) => setTimeout(resolve, 1));
  vi.stubGlobal("chrome", {
    storage: {
      local: {
        get: async (key: string) => (await pause(), structuredClone({ [key]: store[key] })),
        set: async (items: object) => (await pause(), void Object.assign(store, structuredClone(items))),
      },
    },
  });
});

describe("site ledger", () => {
  it("counts sites with and without trackers, each once", async () => {
    await Promise.all([
      recordVisit("a.com"),
      recordVisit("a.com"),
      recordVisit("clean.org"),
      recordCompany("a.com", google),
      recordCompany("b.com", google),
      recordCompany("b.com", meta),
    ]);
    const result = await visitOverview();
    expect([result.sitesWithTrackers, result.siteCount]).toEqual([2, 3]);
    expect(result.companies.map((c) => [c.company, c.sites])).toEqual([
      ["Google", ["a.com", "b.com"]],
      ["Meta", ["b.com"]],
    ]);
  });

  it("stores only site names, company names and dates", async () => {
    await recordCompany("a.com", google);
    expect(store.siteLedger).toEqual({
      version: 1,
      startedAt: today(),
      sites: { "a.com": { firstSeen: today(), lastSeen: today(), companies: { Google: "advertising" } } },
    });
  });

  it("starts again if the saved data is damaged", async () => {
    store.siteLedger = { version: 1, sites: "broken" };
    await recordVisit("a.com");
    expect((await visitOverview()).siteCount).toBe(1);
  });

  it("clears the list", async () => {
    await recordCompany("a.com", google);
    await clearLedger();
    expect(await visitOverview()).toEqual({
      startedAt: today(),
      siteCount: 0,
      sitesWithTrackers: 0,
      companies: [],
    });
  });

  it("uses the local date", () => {
    expect(today(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
  });
});
