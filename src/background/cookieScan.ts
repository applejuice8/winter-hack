import type { CookieSummary, Observed, OverviewData } from "../shared/types";
import { TRACKER_COOKIE_NAMES } from "../data/cookieNames";
import { hostOf, isCountable, siteOf } from "../shared/domain";
import { lookupOutsideTracker, lookupOwner, lookupTracker } from "./trackers";

type Cookie = Pick<chrome.cookies.Cookie, "domain" | "name" | "sameSite" | "expirationDate">;

/** F12: tracking companies that already have cookies here. Names and values are discarded. */
export function groupTrackerCookies(cookies: Pick<Cookie, "domain">[]) {
  const counts = new Map<string, number>();
  for (const { domain } of cookies) {
    const match = lookupTracker(domain);
    if (match) counts.set(match.company, (counts.get(match.company) ?? 0) + 1);
  }
  return [...counts]
    .map(([company, cookieCount]) => ({ company, cookieCount }))
    .sort((a, b) => b.cookieCount - a.cookieCount || a.company.localeCompare(b.company));
}

/** Websites that hold tracking cookies. Most cookies on a tracker's own domain do not say which site set them. */
export function sitesWithTrackerCookies(cookies: Pick<chrome.cookies.Cookie, "domain" | "name" | "partitionKey">[]): string[] {
  const sites = new Set<string>();
  for (const { domain, name, partitionKey } of cookies) {
    // A partitioned cookie records the site it was set on. Otherwise only a known name, such as _ga, ties it to one.
    const partition = hostOf(partitionKey?.topLevelSite ?? "");
    const trackerDomain = partition ? domain : TRACKER_COOKIE_NAMES.find(([known]) => known.test(name))?.[1];
    const host = partition ?? domain.replace(/^\./, "");
    if (trackerDomain && isCountable(host) && lookupOutsideTracker(trackerDomain, host)) sites.add(siteOf(host));
  }
  return [...sites].sort();
}

export async function scanCookies(): Promise<Pick<OverviewData, "cookieCompanies" | "cookieSites">> {
  try {
    // An empty partitionKey asks for partitioned and ordinary cookies together.
    const cookies = await chrome.cookies.getAll({ partitionKey: {} });
    return { cookieCompanies: groupTrackerCookies(cookies), cookieSites: sitesWithTrackerCookies(cookies) };
  } catch {
    return { cookieCompanies: null, cookieSites: [] };
  }
}

const DAY = 86_400;

export function summarizeCookies(first: Cookie[], third: Cookie[], nowSeconds: number): CookieSummary {
  const days = (c: Cookie) => (c.expirationDate ? Math.round((c.expirationDate - nowSeconds) / DAY) : null);
  const lifetimes = third.map(days).filter((d) => d !== null);
  return {
    firstParty: first.length,
    thirdParty: third.length,
    longestThirdPartyDays: lifetimes.length ? Math.max(...lifetimes) : null,
    overOneYear: third
      .map((c) => ({ domain: c.domain.replace(/^\./, ""), name: c.name, days: days(c) ?? 0 }))
      .filter((c) => c.days > 365)
      .sort((a, b) => b.days - a.days),
  };
}

/** F2: cookies for this site and for the outside domains this page contacted. */
export async function readPageCookies(o: Observed): Promise<CookieSummary | null> {
  try {
    const owner = lookupOwner(o.site);
    const contacted = new Set([...Object.values(o.companies).flatMap((c) => c.domains), ...o.otherDomains]);
    const outside = [...contacted].filter((d) => owner === null || lookupOwner(d) !== owner);
    const topLevelSite = `${o.https ? "https" : "http"}://${o.site}`;
    const [first, ...third] = await Promise.all([
      chrome.cookies.getAll({ domain: o.site }),
      ...outside.map((domain) => chrome.cookies.getAll({ domain })),
      ...outside.map((domain) => chrome.cookies.getAll({ domain, partitionKey: { topLevelSite } }).catch(() => [])),
    ]);
    // Only SameSite=None cookies are sent from inside another site's page.
    const sent = third.flat().filter((c) => c.sameSite === "no_restriction" && siteOf(c.domain.replace(/^\./, "")) !== o.site);
    return summarizeCookies(first ?? [], sent, Date.now() / 1000);
  } catch {
    return null;
  }
}
