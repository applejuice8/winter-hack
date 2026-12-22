import { useCallback, useEffect, useRef, useState } from "react";
import { send } from "../shared/messages";
import type { Report } from "../shared/types";
import { findPolicy } from "./policy/readPolicy";

const POLL_MS = 1500;

/** The tab this popup is about. `?tabId=` lets the popup be opened as a page, for tests. */
async function targetTab(): Promise<number | null> {
  const fromUrl = Number(new URLSearchParams(location.search).get("tabId"));
  if (fromUrl) return fromUrl;
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab?.id ?? null;
}

async function readPolicyFor(tabId: number, { observed, policyUrl }: Report): Promise<Report | null> {
  const { host, site, https } = observed;
  const tab = await chrome.tabs.get(tabId);
  const origin = tab.url ? new URL(tab.url).origin : `${https ? "https" : "http"}://${host}`;
  const found = await findPolicy(origin, host, policyUrl);
  if (found.kind === "missing") return send({ type: "policy/missing", tabId, site });
  if (found.kind === "unreadable") return send({ type: "policy/unreadable", tabId, site, url: found.url });
  return send({ type: "policy/analyze", tabId, site, ...found.page });
}

export function useReport() {
  const [tabId, setTabId] = useState<number | null>(null);
  const [report, setReport] = useState<Report | null | undefined>(undefined);
  const [retrying, setRetrying] = useState(false);
  const started = useRef<string | null>(null);

  const refresh = useCallback(async (id: number) => {
    const next = await send({ type: "report/get", tabId: id });
    setReport(next);
    // On a partly seen page the policy link was never looked for, so "no policy" would be a guess.
    if (!next || next.problem || next.partial || next.policy.status !== "pending") return;
    if (started.current === next.observed.site) return;
    // Without a link, wait for the page to finish loading, because the link may still appear.
    // Ad-heavy pages can take a minute to finish, so do not wait once there is one.
    if (!next.policyUrl && (await chrome.tabs.get(id).catch(() => null))?.status !== "complete") return;
    started.current = next.observed.site;
    const analyzed = await readPolicyFor(id, next).catch(() => null);
    if (analyzed) setReport(analyzed);
  }, []);

  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined;
    void targetTab().then((id) => {
      if (id === null) return setReport(null);
      setTabId(id);
      void refresh(id);
      timer = setInterval(() => void refresh(id), POLL_MS);
    });
    return () => clearInterval(timer);
  }, [refresh]);

  const retry = useCallback(async () => {
    if (tabId === null || !report) return;
    setRetrying(true);
    const analyzed = await readPolicyFor(tabId, report).catch(() => null);
    if (analyzed) setReport(analyzed);
    setRetrying(false);
  }, [tabId, report]);

  const reload = useCallback(() => {
    if (tabId === null) return;
    started.current = null;
    setReport(undefined);
    void chrome.tabs.reload(tabId);
  }, [tabId]);

  // The worker still holds the old result while a retry runs.
  const shown: typeof report = retrying && report ? { ...report, policy: { status: "pending" } } : report;
  return { report: shown, tabId, retry, reload };
}
