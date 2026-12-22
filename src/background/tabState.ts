import { hostOf, isCountable, isLocalHost, siteOf } from "../shared/domain";
import type { LoadProblem, Observed, PermissionEvent, PermissionKind, PolicyState, TrackerMatch } from "../shared/types";
import { recordCompany, recordVisit } from "./siteLedger";
import { lookupOutsideTracker, lookupOwner } from "./trackers";

export type TabState = {
  observed: Observed;
  partial: boolean;
  interacted: boolean;
  /** undefined until the content script has looked. */
  policyUrl?: string | null;
  policy: PolicyState;
  /** Chrome shows its own warning or error page instead of the site. */
  problem?: LoadProblem;
};

type Listener = (tabId: number, state: TabState) => void;

const KEY = "tab:";
const FLUSH_MS = 300;
const tabs = new Map<number, TabState>();
const timers = new Map<number, ReturnType<typeof setTimeout>>();
let onChange: Listener = () => {};

/**
 * Chrome stops the service worker when idle, so memory is only a cache of
 * storage.session. Every handler waits for this first; promise callbacks run in
 * order, so events are still applied in the order they arrived.
 */
const ready: Promise<void> = chrome.storage.session.get(null).then((all) => {
  for (const [key, value] of Object.entries(all)) {
    if (key.startsWith(KEY)) tabs.set(Number(key.slice(KEY.length)), value as TabState);
  }
});

export function newTabState(url: string, partial: boolean): TabState | null {
  const host = hostOf(url);
  if (!host) return null;
  return {
    partial,
    interacted: false,
    policy: { status: "pending" },
    observed: {
      host,
      site: siteOf(host),
      https: url.startsWith("https:"),
      local: isLocalHost(host),
      companies: {},
      otherDomains: [],
      permissions: [],
      cookies: null,
    },
  };
}

/** Adds one request. Returns the match when the company or its category is new to this page. */
export function applyRequest(observed: Observed, requestHost: string) {
  const domain = siteOf(requestHost);
  if (domain === observed.site) return null;
  const match = lookupOutsideTracker(requestHost, observed.site);
  if (!match) {
    const owner = lookupOwner(requestHost);
    const ownSite = owner !== null && owner === lookupOwner(observed.site);
    if (!ownSite && !observed.otherDomains.includes(domain)) observed.otherDomains.push(domain);
    return null;
  }
  const seen = observed.companies[match.company];
  if (!seen) {
    observed.companies[match.company] = { category: match.category, domains: [domain], requests: 1 };
    return match;
  }
  seen.requests += 1;
  if (!seen.domains.includes(domain)) seen.domains.push(domain);
  // A company with both ad and analytics domains counts once, as advertising.
  const rank = { advertising: 2, analytics: 1, other: 0 };
  if (rank[match.category] <= rank[seen.category]) return null;
  seen.category = match.category;
  return match;
}

/** Adds hosts from the page's resource list that webRequest did not report. */
export function applyResourceHosts(observed: Observed, hosts: string[]): TrackerMatch[] {
  const seen = new Set([...Object.values(observed.companies).flatMap((c) => c.domains), ...observed.otherDomains]);
  return hosts.filter((h) => !seen.has(siteOf(h))).flatMap((h) => applyRequest(observed, h) ?? []);
}

/** Keeps the first call of each kind, so a page that polls is not counted repeatedly. */
export function applyPermission(state: TabState, kind: PermissionKind, frameWasActive: boolean, atMs: number) {
  if (state.observed.permissions.some((p) => p.kind === kind)) return;
  const event: PermissionEvent = { kind, atMs, beforeInteraction: !frameWasActive && !state.interacted };
  state.observed.permissions.push(event);
}

function changed(tabId: number) {
  if (timers.has(tabId)) return;
  timers.set(
    tabId,
    setTimeout(() => {
      timers.delete(tabId);
      const state = tabs.get(tabId);
      if (!state) return;
      void chrome.storage.session.set({ [KEY + tabId]: state });
      onChange(tabId, state);
    }, FLUSH_MS),
  );
}

export async function getTab(tabId: number): Promise<TabState | null> {
  await ready;
  return tabs.get(tabId) ?? null;
}

export async function updateTab(tabId: number, change: (state: TabState) => void): Promise<TabState | null> {
  await ready;
  const state = tabs.get(tabId);
  if (!state) return null;
  change(state);
  changed(tabId);
  return state;
}

type Opening = { host: string; secure: boolean };
/** The page each tab is trying to open. Only needed for a moment, so it is not saved. */
const opening = new Map<number, Opening>();

/**
 * Chrome tries HTTPS first. If that does not work, it shows its warning at the
 * http:// address, often without reporting an error.
 */
export function isHttpWarning(last: Opening | undefined, url: string): boolean {
  return last !== undefined && last.secure && url.startsWith("http:") && hostOf(url) === last.host;
}

/** False for downloads and empty responses, which leave the current page in place. */
export function replacesPage(statusCode: number, headers: { name: string; value?: string }[] = []): boolean {
  if (statusCode === 204 || statusCode === 205) return false;
  const header = (name: string) => headers.find((h) => h.name.toLowerCase() === name)?.value?.toLowerCase() ?? "";
  if (header("content-disposition").startsWith("attachment")) return false;
  const type = header("content-type");
  return !type || /^(text|image|audio|video)\/|xml|json|pdf/.test(type);
}

function reset(tabId: number, url: string, partial: boolean, problem?: LoadProblem) {
  const state = newTabState(url, partial);
  if (state) {
    state.problem = problem;
    tabs.set(tabId, state);
    changed(tabId);
  } else {
    tabs.delete(tabId);
    void chrome.storage.session.remove(KEY + tabId);
  }
}

const isPrerender = (d: { documentLifecycle?: string }) => d.documentLifecycle === "prerender";

export function startObserving(listener: Listener) {
  onChange = listener;
  const filter = { urls: ["http://*/*", "https://*/*", "ws://*/*", "wss://*/*"] };

  chrome.webRequest.onBeforeRequest.addListener((d) => {
    if (d.tabId < 0 || isPrerender(d)) return undefined;
    void ready.then(() => {
      const host = hostOf(d.url);
      if (d.type === "main_frame") {
        // Not a new page yet: this may still be a download, a cancelled click or an error.
        if (host) opening.set(d.tabId, { host, secure: d.url.startsWith("https:") });
        return;
      }
      const state = tabs.get(d.tabId);
      if (!state || !host) return;
      // A late request from the previous page must not count against this one.
      if (d.frameId === 0 && d.initiator && hostOf(d.initiator) !== state.observed.host) return;
      const fresh = applyRequest(state.observed, host);
      changed(d.tabId);
      if (fresh && isCountable(state.observed.host)) void recordCompany(state.observed.site, fresh);
    });
    return undefined;
  }, filter);

  const pages: chrome.webRequest.RequestFilter = { ...filter, types: ["main_frame"] };
  chrome.webRequest.onResponseStarted.addListener(
    (d) => {
      if (d.tabId < 0 || isPrerender(d)) return;
      void ready.then(() => {
        opening.delete(d.tabId);
        if (!replacesPage(d.statusCode, d.responseHeaders)) return;
        reset(d.tabId, d.url, false);
        const host = hostOf(d.url);
        if (host && isCountable(host)) void recordVisit(siteOf(host));
      });
    },
    pages,
    ["responseHeaders"],
  );

  chrome.webRequest.onErrorOccurred.addListener((d) => {
    // Aborted means cancelled, or Chrome's HTTP warning, which onUpdated handles below.
    if (d.tabId < 0 || isPrerender(d) || d.error === "net::ERR_ABORTED") return;
    void ready.then(() => {
      if (opening.has(d.tabId)) reset(d.tabId, d.url, false, "failed");
    });
  }, pages);

  // Covers pages that appear without a main request: back/forward cache and prerendering.
  chrome.tabs.onUpdated.addListener((tabId, info) => {
    const url = info.url;
    if (!url) return;
    void ready.then(() => {
      if (isHttpWarning(opening.get(tabId), url)) reset(tabId, url, false, "insecure");
      else if (tabs.get(tabId)?.observed.host !== hostOf(url)) reset(tabId, url, true);
    });
  });

  chrome.tabs.onRemoved.addListener((tabId) => {
    void ready.then(() => {
      opening.delete(tabId);
      tabs.delete(tabId);
      void chrome.storage.session.remove(KEY + tabId);
    });
  });
}

/** For tabs that were already open when the extension started. */
export async function ensureTab(tabId: number): Promise<TabState | null> {
  await ready;
  const existing = tabs.get(tabId);
  if (existing) return existing;
  const tab = await chrome.tabs.get(tabId).catch(() => null);
  if (tab?.url) reset(tabId, tab.url, true);
  return tabs.get(tabId) ?? null;
}
