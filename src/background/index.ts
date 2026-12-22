import type { Message } from "../shared/messages";
import type { Grade, Overview } from "../shared/types";
import { scanAllCookies } from "./cookieScan";
import { buildReport } from "./report";
import { clearLedger, recordCompany, recordVisit, startLedger, visitOverview } from "./siteLedger";
import { type TabEntry, TabTracker } from "./tabState";

const WEB = { urls: ["http://*/*", "https://*/*"] };
const GRADE_COLORS: Record<Grade, string> = {
  A: "#1b7f4b",
  B: "#4f7f17",
  C: "#9a6200",
  D: "#b94a08",
  F: "#b3261e",
};

// Content scripts can read extension storage by default. Keep the site list to our own pages.
void chrome.storage.local.setAccessLevel({ accessLevel: "TRUSTED_CONTEXTS" });

const changedTabs = new Set<number>();
let flushTimer: ReturnType<typeof setTimeout> | undefined;

const tracker = new TabTracker({
  visit: (site) => void recordVisit(site),
  company: (site, match) => void recordCompany(site, match),
  changed,
});

function changed(tabId: number): void {
  changedTabs.add(tabId);
  flushTimer ??= setTimeout(flush, 300);
}

// Chrome stops this worker when it is idle, so page state is kept in session storage too.
const restored = chrome.storage.session.get(null).then((stored) => {
  for (const [key, entry] of Object.entries(stored)) {
    if (key.startsWith("tab:")) tracker.tabs.set(Number(key.slice(4)), entry as TabEntry);
  }
});

async function flush(): Promise<void> {
  flushTimer = undefined;
  const tabIds = [...changedTabs].filter((id) => tracker.tabs.has(id));
  changedTabs.clear();
  await chrome.storage.session.set(
    Object.fromEntries(tabIds.map((id) => [`tab:${id}`, tracker.tabs.get(id)])),
  );
  await Promise.all(tabIds.map(updateBadge));
}

async function updateBadge(tabId: number): Promise<void> {
  try {
    const report = await buildReport(tracker, tabId);
    const grade = report.status === "ready" ? report.score.grade : null;
    await chrome.action.setBadgeText({ tabId, text: grade ?? "" });
    if (!grade) return;
    await chrome.action.setBadgeBackgroundColor({ tabId, color: GRADE_COLORS[grade] });
    await chrome.action.setBadgeTextColor({ tabId, color: "#ffffff" });
  } catch {
    // The tab was closed while its badge was being updated.
  }
}

async function overview(): Promise<Overview> {
  const [cookies, visits] = await Promise.all([scanAllCookies(), visitOverview()]);
  return { cookies, visits };
}

async function handle(message: Message) {
  await restored;
  switch (message.type) {
    case "report/get":
      return buildReport(tracker, message.tabId);
    case "overview/clear":
      await clearLedger();
      return overview();
    case "overview/get":
      return overview();
  }
}

chrome.runtime.onInstalled.addListener(() => {
  void startLedger();
  void Promise.all([chrome.tabs.query({}), restored]).then(([tabs]) => {
    for (const { id } of tabs) if (id !== undefined) tracker.dropPartialPage(id);
  });
});

chrome.webRequest.onBeforeRequest.addListener((details) => {
  void restored.then(() => tracker.onRequest(details));
  return undefined;
}, WEB);

chrome.webRequest.onResponseStarted.addListener(
  (details) => void restored.then(() => tracker.onMainResponse(details)),
  { ...WEB, types: ["main_frame"] },
  ["responseHeaders"],
);

chrome.webRequest.onErrorOccurred.addListener(
  (details) => void restored.then(() => tracker.onMainError(details)),
  { ...WEB, types: ["main_frame"] },
);

// A page without trackers sends nothing else, so set its badge once it has loaded.
chrome.tabs.onUpdated.addListener((tabId, { status }) => {
  if (status === "complete") void restored.then(() => changed(tabId));
});

chrome.tabs.onRemoved.addListener((tabId) => {
  tracker.remove(tabId);
  void chrome.storage.session.remove(`tab:${tabId}`);
});

chrome.runtime.onMessage.addListener((message: Message, sender, respond) => {
  if (sender.id !== chrome.runtime.id) return;
  handle(message).then(respond, (error) => {
    console.error(`${message.type} failed`, error);
    respond(null);
  });
  return true;
});
