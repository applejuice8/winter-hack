import { z } from "zod";
import type { TrackerMatch, VisitOverview } from "../shared/types";
import { groupByCompany, strongest } from "./trackers";

/**
 * Which tracking companies each visited site contacted, since install.
 * Site names, company names and dates only. Never URLs, titles or cookie values.
 */
const KEY = "siteLedger";
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const ledgerSchema = z.object({
  version: z.literal(1),
  startedAt: day,
  sites: z.record(
    z.string(),
    z.object({
      firstSeen: day,
      lastSeen: day,
      companies: z.record(z.string(), z.enum(["advertising", "analytics", "other"])),
    }),
  ),
});
type Ledger = z.infer<typeof ledgerSchema>;

/** Local calendar date as YYYY-MM-DD. */
export function today(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

const emptyLedger = (): Ledger => ({ version: 1, startedAt: today(), sites: {} });

// Several tabs report at once. Running one change at a time stops them overwriting each other.
let queue: Promise<unknown> = Promise.resolve();
function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task);
  queue = run.catch(() => undefined);
  return run;
}

async function read(): Promise<Ledger> {
  const parsed = ledgerSchema.safeParse((await chrome.storage.local.get(KEY))[KEY]);
  return parsed.success ? parsed.data : emptyLedger();
}

/** Applies a change and saves only if it reports that something is new. */
function update(change: (ledger: Ledger) => boolean): Promise<void> {
  return enqueue(async () => {
    const ledger = await read();
    if (change(ledger)) await chrome.storage.local.set({ [KEY]: ledger });
  });
}

function touch(ledger: Ledger, site: string): { changed: boolean; record: Ledger["sites"][string] } {
  const date = today();
  const existing = ledger.sites[site];
  if (!existing) {
    const record = { firstSeen: date, lastSeen: date, companies: {} };
    ledger.sites[site] = record;
    return { changed: true, record };
  }
  const changed = existing.lastSeen !== date;
  existing.lastSeen = date;
  return { changed, record: existing };
}

/** Sets the start date at install, so "counting since" is right before the first visit. */
export function startLedger(): Promise<void> {
  return enqueue(async () => {
    await chrome.storage.local.set({ [KEY]: await read() });
  });
}

export function recordVisit(site: string): Promise<void> {
  return update((ledger) => touch(ledger, site).changed);
}

export function recordCompany(site: string, { company, category }: TrackerMatch): Promise<void> {
  return update((ledger) => {
    const { changed, record } = touch(ledger, site);
    const before = record.companies[company];
    const after = before ? strongest(before, category) : category;
    record.companies[company] = after;
    return changed || before !== after;
  });
}

export function clearLedger(): Promise<void> {
  return enqueue(() => chrome.storage.local.set({ [KEY]: emptyLedger() }));
}

export function visitOverview(): Promise<VisitOverview> {
  return enqueue(async () => {
    const { startedAt, sites } = await read();
    const entries = Object.entries(sites);
    return {
      startedAt,
      siteCount: entries.length,
      sitesWithTrackers: entries.filter(([, s]) => Object.keys(s.companies).length > 0).length,
      companies: groupByCompany(
        entries.flatMap(([site, s]) =>
          Object.entries(s.companies).map(([company, category]) => ({ company, category, site })),
        ),
      ),
    };
  });
}
