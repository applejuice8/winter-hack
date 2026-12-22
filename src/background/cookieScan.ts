import { matchCookieName } from "../data/cookieNames";
import type { CookieOverview, PageCompany, PageCookies, TrackerMatch } from "../shared/types";
import { groupByCompany, isOwnSite, matchCookieDomain, siteOf } from "./trackers";

type Cookie = chrome.cookies.Cookie;

const DAY = 86_400;

/** The website a partitioned cookie was set on. */
function partitionSite(cookie: Cookie): string | null {
  const url = cookie.partitionKey?.topLevelSite;
  return url && URL.canParse(url) ? siteOf(new URL(url).hostname) : null;
}

/** Only SameSite=None cookies are sent to a company from other websites. */
const worksAcrossSites = (cookie: Cookie) => cookie.sameSite === "no_restriction";

/** Works out which websites hold tracking cookies. Cookie values are never read. */
export function summarizeCookies(cookies: Cookie[]): CookieOverview {
  const pairs: (TrackerMatch & { site: string })[] = [];
  const ownDomain = new Set<string>();

  for (const cookie of cookies) {
    // Known tracker cookie stored under the website's own name, such as _ga.
    const named = matchCookieName(cookie.name);
    const site = siteOf(cookie.domain.replace(/^\./, ""));
    if (named && site && !cookie.partitionKey && !isOwnSite(named.company, site)) {
      pairs.push({ ...named, site });
      continue;
    }

    // Cookie on a tracker's own domain. Partitioned ones also say which website they belong to.
    const tracker = matchCookieDomain(cookie.domain);
    if (!tracker) continue;
    const partition = partitionSite(cookie);
    if (partition) {
      if (!isOwnSite(tracker.company, partition)) pairs.push({ ...tracker, site: partition });
    } else if (worksAcrossSites(cookie)) {
      ownDomain.add(tracker.company);
    }
  }

  return {
    siteCount: new Set(pairs.map((p) => p.site)).size,
    companies: groupByCompany(pairs),
    ownDomainCompanies: [...ownDomain].sort((a, b) => a.localeCompare(b)),
  };
}

/** An empty partitionKey asks for partitioned and ordinary cookies together. */
export async function scanAllCookies(): Promise<CookieOverview | null> {
  try {
    return summarizeCookies(await chrome.cookies.getAll({ partitionKey: {} }));
  } catch (error) {
    console.error("Cookie scan failed", error);
    return null;
  }
}

/** Cookies the page's tracking companies hold: shared ones, plus those tied to this site. */
export function summarizePageCookies(cookies: Cookie[], site: string, nowSeconds: number): PageCookies {
  const relevant = cookies.filter((c) =>
    c.partitionKey ? partitionSite(c) === site : worksAcrossSites(c),
  );
  const days = (c: Cookie) => (c.expirationDate ? (c.expirationDate - nowSeconds) / DAY : 0);
  return {
    count: relevant.length,
    longestDays: Math.round(Math.max(0, ...relevant.map(days))),
    overOneYear: relevant
      .filter((c) => days(c) > 365)
      .map((c) => ({ name: c.name, domain: c.domain.replace(/^\./, "") })),
  };
}

export async function scanPageCookies(companies: PageCompany[], site: string): Promise<PageCookies | null> {
  try {
    const domains = companies.flatMap((c) => c.domains);
    const found = await Promise.all(
      domains.map((domain) => chrome.cookies.getAll({ domain, partitionKey: {} })),
    );
    return summarizePageCookies(found.flat(), site, Date.now() / 1000);
  } catch (error) {
    console.error("Page cookie scan failed", error);
    return null;
  }
}
