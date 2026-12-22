import { getDomain } from "tldts";
import data from "../data/trackers.json";
import type { CompanySites, TrackerCategory, TrackerMatch } from "../shared/types";

interface TrackerEntry {
  company: string;
  category: TrackerCategory;
  /** True when every URL on the domain is tracking unless a "!" rule says otherwise. */
  block?: boolean;
  /** URL patterns, first match wins. A leading "!" means "not tracking". */
  rules?: string[];
}

const trackers = data.trackers as Record<string, TrackerEntry>;
const owners = data.owners as Record<string, string>;
const compiled = new Map<string, { tracks: boolean; pattern: RegExp }[]>();

/** Registrable domain ("news.example.co.uk" to "example.co.uk"). null for IPs and localhost. */
export function siteOf(host: string): string | null {
  return getDomain(host, { allowPrivateDomains: true });
}

/** Finds the entry for a host or its closest parent domain. */
function findUp<T>(table: Record<string, T>, host: string): { domain: string; value: T } | null {
  const labels = host.toLowerCase().split(".");
  for (let i = 0; i < labels.length - 1; i++) {
    const domain = labels.slice(i).join(".");
    if (Object.hasOwn(table, domain)) return { domain, value: table[domain] as T };
  }
  return null;
}

function rulesFor(domain: string, entry: TrackerEntry) {
  let rules = compiled.get(domain);
  if (!rules) {
    rules = (entry.rules ?? []).map((rule) => {
      const tracks = !rule.startsWith("!");
      return { tracks, pattern: new RegExp(tracks ? rule : rule.slice(1), "i") };
    });
    compiled.set(domain, rules);
  }
  return rules;
}

const trackingCompanies = new Set(Object.values(trackers).map((t) => t.company));

/** The tracking company that owns a site, if any. Its own tracking there is not counted. */
export function trackerOwner(site: string): string | null {
  const owner = findUp(owners, site)?.value;
  return owner && trackingCompanies.has(owner) ? owner : null;
}

/** True when the site belongs to the tracking company (YouTube and Google, for example). */
export function isOwnSite(company: string, site: string): boolean {
  return findUp(owners, site)?.value === company;
}

/** Decides from the full URL, so a font file from an ad company does not count as tracking. */
export function matchRequest(url: string): TrackerMatch | null {
  const hit = findUp(trackers, new URL(url).hostname);
  if (!hit) return null;
  const rule = rulesFor(hit.domain, hit.value).find((r) => r.pattern.test(url));
  if (!(rule ? rule.tracks : hit.value.block)) return null;
  return { company: hit.value.company, category: hit.value.category };
}

/**
 * Tracker for a cookie domain. Mixed-use domains are left out: a cookie on facebook.com may
 * only mean that the user logged in there.
 */
export function matchCookieDomain(domain: string): TrackerMatch | null {
  const hit = findUp(trackers, domain.replace(/^\./, ""));
  return hit?.value.block ? { company: hit.value.company, category: hit.value.category } : null;
}

const STRENGTH: Record<TrackerCategory, number> = { advertising: 2, analytics: 1, other: 0 };

/** A company seen as both analytics and advertising counts as advertising. */
export function strongest(a: TrackerCategory, b: TrackerCategory): TrackerCategory {
  return STRENGTH[a] >= STRENGTH[b] ? a : b;
}

/** Groups "company X was seen on site Y" pairs by company, most sites first. */
export function groupByCompany(pairs: Iterable<TrackerMatch & { site: string }>): CompanySites[] {
  const byCompany = new Map<string, { category: TrackerCategory; sites: Set<string> }>();
  for (const { company, category, site } of pairs) {
    const entry = byCompany.get(company);
    if (entry) {
      entry.category = strongest(entry.category, category);
      entry.sites.add(site);
    } else {
      byCompany.set(company, { category, sites: new Set([site]) });
    }
  }
  return [...byCompany]
    .map(([company, { category, sites }]) => ({ company, category, sites: [...sites].sort() }))
    .sort((a, b) => b.sites.length - a.sites.length || a.company.localeCompare(b.company));
}
