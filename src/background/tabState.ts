import type { LoadProblem, PageCompany, TrackerMatch } from "../shared/types";
import { isOwnSite, matchRequest, siteOf, strongest } from "./trackers";

/** What we know about the page in a tab. Host names only, never full URLs. */
export interface PageState {
  host: string;
  /** null for localhost and IP addresses, which are not checked. */
  site: string | null;
  secure: boolean;
  /** True when the page was watched from its first response. */
  fromStart?: boolean;
  documentId?: string;
  companies: Record<string, PageCompany>;
}

export interface TabEntry {
  page?: PageState;
  /** A page Chrome loaded in advance. It becomes `page` if the user opens it. */
  prerendered?: PageState;
  /** Documents this tab has left. Their late requests must not count against the new page. */
  left: string[];
  /** The open page loaded before we were watching, so its next document ID is ignored. */
  missedStart?: boolean;
  /** The page being opened. Still set afterwards if Chrome showed its own page instead. */
  opening?: { host: string; secure: boolean; failed: boolean };
}

export interface TabEvents {
  visit(site: string): void;
  company(site: string, match: TrackerMatch): void;
  changed(tabId: number): void;
}

/** The fields of a webRequest event that matter here. */
export interface RequestInfo {
  tabId: number;
  frameId: number;
  parentFrameId: number;
  url: string;
  type: string;
  initiator?: string;
  documentId?: string;
  parentDocumentId?: string;
  documentLifecycle?: string;
}
export interface ResponseInfo extends RequestInfo {
  statusCode: number;
  responseHeaders?: { name: string; value?: string }[];
}

function newPage(url: string): PageState | null {
  if (!/^https?:/.test(url) || !URL.canParse(url)) return null;
  const { hostname, protocol } = new URL(url);
  return { host: hostname, site: siteOf(hostname), secure: protocol === "https:", companies: {} };
}

/** False for downloads and empty responses, which leave the current page in place. */
export function replacesPage({ statusCode, responseHeaders }: ResponseInfo): boolean {
  if (statusCode === 204 || statusCode === 205) return false;
  const header = (name: string) =>
    responseHeaders?.find((h) => h.name.toLowerCase() === name)?.value?.toLowerCase() ?? "";
  if (header("content-disposition").startsWith("attachment")) return false;
  const type = header("content-type");
  return !type || /^(text|image|audio|video)\/|xml|json|pdf/.test(type);
}

export class TabTracker {
  readonly tabs = new Map<number, TabEntry>();

  constructor(private readonly events: TabEvents) {}

  private entry(tabId: number): TabEntry {
    let entry = this.tabs.get(tabId);
    if (!entry) this.tabs.set(tabId, (entry = { left: [] }));
    return entry;
  }

  private show(tabId: number, page: PageState): void {
    const entry = this.entry(tabId);
    const old = entry.page?.documentId;
    if (old && old !== page.documentId) entry.left = [...entry.left.slice(-9), old];
    entry.page = page;
    entry.prerendered = undefined;
    entry.missedStart = false;
    entry.opening = undefined;
    if (page.site) {
      this.events.visit(page.site);
      for (const company of Object.values(page.companies)) this.events.company(page.site, company);
    }
    this.events.changed(tabId);
  }

  /** The main document's response has started, so the tab is about to show a new page. */
  onMainResponse(info: ResponseInfo): void {
    if (info.tabId < 0 || !replacesPage(info)) return;
    const page = newPage(info.url);
    if (!page) return;
    page.fromStart = true;
    if (info.documentLifecycle === "prerender") this.entry(info.tabId).prerendered = page;
    else this.show(info.tabId, page);
  }

  /** The main document could not be loaded. Aborted ones leave the tab where it was. */
  onMainError(info: RequestInfo & { error: string }): void {
    if (info.error !== "net::ERR_ABORTED") this.setOpening(info, true);
  }

  private setOpening(info: RequestInfo, failed: boolean): void {
    if (info.tabId < 0 || info.documentLifecycle === "prerender") return;
    const { hostname, protocol } = new URL(info.url);
    this.entry(info.tabId).opening = { host: hostname, secure: protocol === "https:", failed };
    if (failed) this.events.changed(info.tabId);
  }

  onRequest(info: RequestInfo): void {
    if (info.type === "main_frame") return this.setOpening(info, false);
    if (info.tabId < 0) return;
    const entry = this.entry(info.tabId);
    const { documentId } = info;
    if (documentId && entry.left.includes(documentId)) return;
    if (info.parentDocumentId && entry.left.includes(info.parentDocumentId)) return;

    if (info.documentLifecycle === "prerender") {
      const page = entry.prerendered;
      if (!page) return;
      if (info.parentFrameId === -1) page.documentId ??= documentId;
      this.addRequest(info, page);
      return;
    }

    if (entry.missedStart) {
      if (info.frameId === 0 && documentId) {
        entry.left.push(documentId);
        entry.missedStart = false;
      }
      return;
    }

    if (info.frameId === 0 && documentId) {
      if (entry.page && !entry.page.documentId) {
        entry.page.documentId = documentId;
      } else if (entry.page?.documentId !== documentId) {
        // A new page that sent no main request: opened from a prerender, or served by the
        // site's own service worker.
        const page =
          entry.prerendered?.documentId === documentId
            ? entry.prerendered
            : info.initiator && newPage(info.initiator);
        if (!page) return;
        page.documentId = documentId;
        this.show(info.tabId, page);
      }
    }
    if (entry.page && this.addRequest(info, entry.page)) this.events.changed(info.tabId);
  }

  /** Adds a request to the page. Returns true if it went to a tracking company. */
  private addRequest(info: RequestInfo, page: PageState): boolean {
    if (!page.site) return false;
    const { hostname } = new URL(info.url);
    const domain = siteOf(hostname) ?? hostname;
    if (domain === page.site) return false;
    const match = matchRequest(info.url);
    if (!match || isOwnSite(match.company, page.site)) return false;

    const known = page.companies[match.company];
    const category = known ? strongest(known.category, match.category) : match.category;
    if (known) {
      known.requests++;
      if (!known.domains.includes(domain)) known.domains.push(domain);
    } else {
      page.companies[match.company] = { ...match, domains: [domain], requests: 1 };
    }
    if (known?.category !== category || !known) {
      page.companies[match.company]!.category = category;
      const visible = this.tabs.get(info.tabId)?.page === page;
      if (visible) this.events.company(page.site, { company: match.company, category });
    }
    return true;
  }

  /** The page state for a tab, if it matches what the tab is showing now. */
  current(tabId: number, tabUrl: string): PageState | null {
    const host = new URL(tabUrl).hostname;
    const entry = this.tabs.get(tabId);
    if (entry?.page?.host === host) return entry.page;
    if (entry?.prerendered?.host === host) {
      this.show(tabId, entry.prerendered);
      return entry.page ?? null;
    }
    return null;
  }

  /** Why the tab shows one of Chrome's own pages instead of the site, if it does. */
  loadProblem(tabId: number, tabUrl: string): LoadProblem | null {
    const { hostname, protocol } = new URL(tabUrl);
    const opening = this.tabs.get(tabId)?.opening;
    if (opening?.host !== hostname) return null;
    // Chrome tries HTTPS first. If that does not work, it shows its warning at the http://
    // address without requesting it. It does not always report an error.
    if (opening.secure && protocol === "http:") return "insecure";
    return opening.failed ? "failed" : null;
  }

  /**
   * Called at install for tabs that are already open. Part of their traffic was missed, and a
   * partial result would look too good, so the popup asks for a reload instead.
   */
  dropPartialPage(tabId: number): void {
    const entry = this.entry(tabId);
    if (entry.page?.fromStart) return;
    if (entry.page?.documentId) entry.left.push(entry.page.documentId);
    else entry.missedStart = true;
    entry.page = undefined;
    this.events.changed(tabId);
  }

  remove(tabId: number): void {
    this.tabs.delete(tabId);
  }
}
