import { z } from "zod";
import { today } from "../shared/domain";
import type { OverviewData, TrackerMatch } from "../shared/types";

const KEY = "siteLedger";

const ledgerSchema = z.object({
  version: z.literal(1),
  startedAt: z.string(),
  sites: z.record(
    z.string(),
    z.object({
      firstSeen: z.string(),
      lastSeen: z.string(),
      companies: z.record(z.string(), z.enum(["advertising", "analytics", "other"])),
    }),
  ),
});
export type SiteLedger = z.infer<typeof ledgerSchema>;

const empty = (): SiteLedger => ({ version: 1, startedAt: today(), sites: {} });

async function read(): Promise<SiteLedger> {
  const stored = (await chrome.storage.local.get(KEY))[KEY];
  const parsed = ledgerSchema.safeParse(stored);
  return parsed.success ? parsed.data : empty();
}

// Tabs write at the same time. Running one read-change-write at a time keeps
// one tab from overwriting another's update.
let queue: Promise<unknown> = Promise.resolve();
function enqueue<T>(job: () => Promise<T>): Promise<T> {
  const run = queue.then(job, job);
  queue = run.catch(() => {});
  return run;
}

/** `change` returns true when something new was added. Nothing is written otherwise. */
function update(change: (ledger: SiteLedger) => boolean): Promise<void> {
  return enqueue(async () => {
    const ledger = await read();
    if (change(ledger)) await chrome.storage.local.set({ [KEY]: ledger });
  });
}

function touch(ledger: SiteLedger, site: string): boolean {
  const day = today();
  const entry = Object.hasOwn(ledger.sites, site) ? ledger.sites[site] : undefined;
  if (!entry) {
    ledger.sites[site] = { firstSeen: day, lastSeen: day, companies: {} };
    return true;
  }
  if (entry.lastSeen === day) return false;
  entry.lastSeen = day;
  return true;
}

export function recordVisit(site: string): Promise<void> {
  return update((ledger) => touch(ledger, site));
}

export function recordCompany(site: string, match: TrackerMatch): Promise<void> {
  return update((ledger) => {
    const touched = touch(ledger, site);
    const { companies } = ledger.sites[site]!;
    if (companies[match.company] === match.category) return touched;
    companies[match.company] = match.category;
    return true;
  });
}

export function clearLedger(): Promise<void> {
  return enqueue(() => chrome.storage.local.set({ [KEY]: empty() }));
}

export async function summarizeLedger(): Promise<Omit<OverviewData, "cookieCompanies" | "cookieSites">> {
  const ledger = await enqueue(read);
  const byCompany = new Map<string, string[]>();
  let sitesWithTrackers = 0;
  for (const [site, { companies }] of Object.entries(ledger.sites)) {
    const names = Object.keys(companies);
    if (names.length) sitesWithTrackers += 1;
    for (const name of names) byCompany.set(name, [...(byCompany.get(name) ?? []), site]);
  }
  return {
    startedAt: ledger.startedAt,
    sitesVisited: Object.keys(ledger.sites).length,
    sitesWithTrackers,
    topCompanies: [...byCompany]
      .map(([company, sites]) => ({ company, sites: sites.sort() }))
      .sort((a, b) => b.sites.length - a.sites.length || a.company.localeCompare(b.company)),
  };
}
