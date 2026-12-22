import type { Report, TrackerCategory } from "../shared/types";
import { scanPageCookies } from "./cookieScan";
import { scoreBehavior } from "./scoring";
import type { TabTracker } from "./tabState";
import { trackerOwner } from "./trackers";

const ORDER: Record<TrackerCategory, number> = { advertising: 0, analytics: 1, other: 2 };

export async function buildReport(tracker: TabTracker, tabId: number): Promise<Report> {
  // Without the "tabs" permission, url is missing for pages we have no access to.
  const { url } = await chrome.tabs.get(tabId);
  if (!url || !/^https?:/.test(url)) return { status: "unsupported" };

  const page = tracker.current(tabId, url);
  if (!page) {
    const host = new URL(url).hostname;
    const problem = tracker.loadProblem(tabId, url);
    return problem ? { status: "not-loaded", host, problem } : { status: "reload", host };
  }
  if (!page.site) return { status: "unsupported" };

  const companies = Object.values(page.companies).sort(
    (a, b) => ORDER[a.category] - ORDER[b.category] || b.requests - a.requests,
  );
  const cookies = await scanPageCookies(companies, page.site);
  const { host, secure } = page;
  return {
    status: "ready",
    host,
    secure,
    owner: trackerOwner(page.site),
    companies,
    cookies,
    score: scoreBehavior({ secure, companies, cookies }),
  };
}
