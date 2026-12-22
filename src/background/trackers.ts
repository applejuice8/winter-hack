import data from "../data/trackers.json";
import type { TrackerCategory, TrackerMatch } from "../shared/types";

const categories = new Map(Object.entries(data.trackers as Record<string, TrackerCategory>));
const owners = new Map<string, string>();
for (const [company, domains] of Object.entries(data.owners as Record<string, string[]>)) {
  for (const domain of domains) owners.set(domain, company);
}

/** Tries a.b.example.com, then b.example.com, then example.com. */
function walkUp<T>(host: string, map: Map<string, T>): { domain: string; value: T } | null {
  const labels = host.replace(/^\./, "").toLowerCase().split(".");
  for (let i = 0; i < labels.length - 1; i++) {
    const domain = labels.slice(i).join(".");
    const value = map.get(domain);
    if (value !== undefined) return { domain, value };
  }
  return null;
}

/** Owner of any known domain, tracker or not. */
export function lookupOwner(host: string): string | null {
  return walkUp(host, owners)?.value ?? null;
}

/** Null when the domain is unknown or is not a tracker. */
export function lookupTracker(host: string): TrackerMatch | null {
  const hit = walkUp(host, categories);
  return hit && { company: lookupOwner(host) ?? hit.domain, category: hit.value };
}

const trackingCompanies = new Set([...categories.keys()].map(lookupOwner));

/** The tracking company that runs this site, if any. Decision D3 leaves it out of the grade. */
export function trackingOwner(site: string): string | null {
  const owner = lookupOwner(site);
  return trackingCompanies.has(owner) ? owner : null;
}

/** Decision D3: a company is not an outside company on a site it owns. */
export function lookupOutsideTracker(host: string, site: string): TrackerMatch | null {
  const match = lookupTracker(host);
  return match && match.company !== lookupOwner(site) ? match : null;
}
