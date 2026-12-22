import { beforeEach, expect, test, vi } from "vitest";
import { clearLedger, recordCompany, recordVisit, summarizeLedger } from "../src/background/siteLedger";
import { fakeArea } from "./helpers";

let local: ReturnType<typeof fakeArea>;
const use = (initial = {}) => vi.stubGlobal("chrome", { storage: { local: (local = fakeArea(initial)) } });
beforeEach(() => void use());
const google = { company: "Google", category: "advertising" } as const;
const meta = { company: "Meta", category: "advertising" } as const;

test("sites count once, sites without trackers count, companies sort by sites", async () => {
  await recordVisit("a.com"); await recordVisit("a.com"); await recordVisit("clean.org");
  await recordCompany("a.com", meta); await recordCompany("a.com", google);
  await recordCompany("b.com", google); // a tracker can load before the visit is recorded
  expect(await summarizeLedger()).toMatchObject({
    sitesVisited: 3, sitesWithTrackers: 2,
    topCompanies: [{ company: "Google", sites: ["a.com", "b.com"] }, { company: "Meta", sites: ["a.com"] }],
  });
});

test("writes at the same time all survive", async () => {
  await Promise.all(Array.from({ length: 20 }, (_, i) => recordCompany(`s${i}.com`, google)));
  expect((await summarizeLedger()).sitesVisited).toBe(20);
});

test("damaged data resets, and clear restarts the count", async () => {
  use({ siteLedger: { version: 1, sites: "broken" } });
  expect((await summarizeLedger()).sitesVisited).toBe(0);
  await recordVisit("a.com");
  await clearLedger();
  expect((await summarizeLedger()).sitesVisited).toBe(0);
});

test("nothing is written when nothing is new", async () => {
  await recordVisit("a.com");
  const set = vi.spyOn(local, "set");
  await recordVisit("a.com");
  expect(set).not.toHaveBeenCalled();
});
