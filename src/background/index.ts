import { hostOf, isCountable, today } from "../shared/domain";
import { HOSTED_URL } from "../shared/hosted";
import type { Message } from "../shared/messages";
import { messageSchema } from "../shared/schema";
import { loadSettings } from "../shared/settings";
import type { ChatReply, OverviewData, PolicyResult, Report } from "../shared/types";
import { readPageCookies, scanCookies } from "./cookieScan";
import { analyzeHosted, askHosted } from "./hosted";
import { listModels } from "./models";
import { analyzePolicy, answerQuestion, configuredProviders, LlmError, testProvider } from "./llm";
import { clearCache, countCache, readBundled, readCache, writeCache } from "./policyCache";
import { scorePage } from "./scoring";
import { clearLedger, recordCompany, summarizeLedger } from "./siteLedger";
import { applyPermission, applyResourceHosts, ensureTab, startObserving, updateTab, type TabState } from "./tabState";
import { trackingOwner } from "./trackers";
import { verifyAnalysis } from "./verify";

// Content scripts can read storage.local by default, and it holds the API keys.
void chrome.storage.local.setAccessLevel({ accessLevel: "TRUSTED_CONTEXTS" });

const COLORS = { A: "#1b7f4b", B: "#4f7f17", C: "#9a6200", D: "#b94a08", F: "#b3261e" };

async function refresh(state: TabState) {
  const { observed } = state;
  const cookies = await readPageCookies(observed);
  if (cookies) observed.cookies = cookies;
  if (state.policy.status === "pending") {
    const cached = await readCache(observed.site);
    if (cached) state.policy = { status: "ready", result: cached };
  }
}

async function paintBadge(tabId: number, state: TabState) {
  if (state.problem) {
    await Promise.all([
      chrome.action.setBadgeText({ tabId, text: "" }),
      chrome.action.setTitle({ tabId, title: "PermissionLens: this page did not load" }),
    ]).catch(() => {}); // The tab was closed.
    return;
  }
  await refresh(state);
  const { grade, behaviorOnly } = scorePage(state.observed, state.policy);
  try {
    await Promise.all([
      chrome.action.setBadgeText({ tabId, text: state.partial ? "?" : grade }),
      chrome.action.setBadgeBackgroundColor({ tabId, color: state.partial ? "#5b6762" : COLORS[grade] }),
      chrome.action.setBadgeTextColor({ tabId, color: "#ffffff" }),
      chrome.action.setTitle({
        tabId,
        title: state.partial
          ? "PermissionLens: reload the page for a full check"
          : `PermissionLens: grade ${grade}${behaviorOnly ? " (behavior only)" : ""}`,
      }),
    ]);
  } catch {
    // The tab was closed.
  }
}

startObserving((tabId, state) => void paintBadge(tabId, state));

async function report(tabId: number): Promise<Report | null> {
  const state = await ensureTab(tabId);
  if (!state) return null;
  if (!state.problem) await refresh(state);
  const { observed, partial, policyUrl, policy } = state;
  return {
    observed, partial, policy,
    problem: state.problem ?? null,
    owner: trackingOwner(observed.site),
    policyUrl: policyUrl ?? null,
    score: scorePage(observed, policy),
  };
}

/** Applies a policy result only if the tab is still on the same site. */
async function setPolicy(tabId: number, site: string, policy: TabState["policy"]) {
  await updateTab(tabId, (state) => {
    if (state.observed.site === site) state.policy = policy;
  });
  return report(tabId);
}

async function analyze(m: Extract<Message, { type: "policy/analyze" }>): Promise<Report | null> {
  const done = async (result: PolicyResult) => {
    await writeCache(m.site, result);
    return setPolicy(m.tabId, m.site, { status: "ready", result });
  };
  const settings = await loadSettings();
  const ownKey = configuredProviders(settings).length > 0;
  const canAnalyze = ownKey || Boolean(HOSTED_URL);

  const bundled = readBundled(m.site);
  if (bundled) {
    const { analysis, dropped } = verifyAnalysis(bundled.analysis, m.text, m.links);
    // If the policy has changed since, prefer a fresh reading. Without any AI, tolerate small changes only.
    if (dropped === 0 || (!canAnalyze && dropped <= 2)) {
      return done({ url: m.url, via: bundled.via, analyzedAt: bundled.analyzedAt, dropped, analysis });
    }
  }
  if (!canAnalyze) return setPolicy(m.tabId, m.site, { status: "no-key", url: m.url });
  try {
    const { analysis: raw, via } = await (ownKey ? analyzePolicy(settings, m.text, m.links) : analyzeHosted(m.text, m.links));
    const { analysis, dropped } = verifyAnalysis(raw, m.text, m.links);
    return done({ url: m.url, via, analyzedAt: today(), dropped, analysis });
  } catch (error) {
    const message = error instanceof Error ? error.message : "The policy could not be analyzed";
    return setPolicy(m.tabId, m.site, { status: "error", url: m.url, message });
  }
}

async function ask(m: Extract<Message, { type: "chat/ask" }>): Promise<ChatReply> {
  try {
    const settings = await loadSettings();
    const hosted = HOSTED_URL && !configuredProviders(settings).length;
    return { ok: true, ...(await (hosted ? askHosted(m.question, m.history, m.sources) : answerQuestion(settings, m.question, m.history, m.sources, m.choice))) };
  } catch (error) {
    return { ok: false, message: error instanceof LlmError ? error.message : "The question could not be answered" };
  }
}

async function overview(): Promise<OverviewData> {
  const [ledger, cookies] = await Promise.all([summarizeLedger(), scanCookies()]);
  return { ...ledger, ...cookies };
}

async function fromPage(m: Message, tabId: number, pageUrl: string): Promise<void> {
  await updateTab(tabId, (state) => {
    // The tab may have moved on since the message was sent.
    if (hostOf(pageUrl) !== state.observed.host) return;
    if (m.type === "page/resources") {
      const { host, site } = state.observed;
      for (const match of applyResourceHosts(state.observed, m.hosts)) {
        if (isCountable(host)) void recordCompany(site, match);
      }
    }
    if (m.type === "page/permission") applyPermission(state, m.kind, m.frameWasActive, m.atMs);
    if (m.type === "page/interacted") state.interacted = true;
    if (m.type === "page/policy-link") state.policyUrl = m.url;
  });
}

async function fromExtension(m: Message): Promise<unknown> {
  switch (m.type) {
    case "report/get": return report(m.tabId);
    case "policy/analyze": return analyze(m);
    case "policy/missing": return setPolicy(m.tabId, m.site, { status: "not-found" });
    case "policy/unreadable": return setPolicy(m.tabId, m.site, { status: "unreadable", url: m.url });
    case "overview/get": return overview();
    case "overview/clear": await clearLedger(); return overview();
    case "llm/test": return testProvider(await loadSettings(), m.provider);
    case "chat/ask": return ask(m);
    case "models/list": return listModels(await loadSettings(), m.provider);
    case "cache/count": return countCache();
    case "cache/clear": return clearCache();
    default: return null;
  }
}

chrome.runtime.onMessage.addListener((raw, sender, reply) => {
  const m = messageSchema.safeParse(raw).data;
  if (!m || sender.id !== chrome.runtime.id) return false;
  if (m.type.startsWith("page/")) {
    if (sender.tab?.id !== undefined) void fromPage(m, sender.tab.id, sender.tab.url ?? "");
    return false;
  }
  // Only this extension's own pages may ask for reports or change anything.
  if (!sender.url?.startsWith(chrome.runtime.getURL(""))) return false;
  fromExtension(m).then(reply, (error: unknown) => {
    console.error("PermissionLens:", error);
    reply(null);
  });
  return true;
});
