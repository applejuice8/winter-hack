import { useCallback, useEffect, useRef, useState } from "react";
import { send } from "../shared/messages";
import { buildChunks, citations, retrieve, type Source } from "../shared/rag";
import type { ChatChoice, Report } from "../shared/types";
import { findPolicy } from "./policy/readPolicy";

export type Turn =
  | { role: "user"; content: string }
  | { role: "assistant"; content: string; sources: Source[]; via: string }
  | { role: "error"; content: string };

const HISTORY_TURNS = 6;

/** The policy is fetched again, because only the readings are stored, not the text. */
async function fetchPolicyText(report: Report, tabId: number | null): Promise<string | null> {
  const { observed, policyUrl, policy } = report;
  const url = policy.status === "ready" ? policy.result.url : policyUrl;
  if (!url) return null;
  const tab = tabId === null ? null : await chrome.tabs.get(tabId).catch(() => null);
  const origin = tab?.url ? new URL(tab.url).origin : `${observed.https ? "https" : "http"}://${observed.host}`;
  const found = await findPolicy(origin, observed.host, url);
  return found.kind === "read" ? found.page.text : null;
}

/** Lives in the popup's top component, so the conversation survives switching tabs. */
export function useChat(report: Report | null | undefined, tabId: number | null, choice: ChatChoice | null, blocked: boolean) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [busy, setBusy] = useState(false);
  const policyText = useRef<{ site: string; text: string | null } | null>(null);
  const site = report?.observed.site;

  // A conversation about one site must not carry over to the next.
  useEffect(() => {
    setTurns([]);
    policyText.current = null;
  }, [site]);

  const ask = useCallback(async (question: string) => {
    const text = question.trim();
    if (!report || !text || busy || blocked) return;
    setBusy(true);
    const history = turns.flatMap((t) => (t.role === "error" ? [] : [{ role: t.role, content: t.content }])).slice(-HISTORY_TURNS);
    setTurns((t) => [...t, { role: "user", content: text }]);
    try {
      if (policyText.current?.site !== report.observed.site) {
        policyText.current = { site: report.observed.site, text: await fetchPolicyText(report, tabId).catch(() => null) };
      }
      // Earlier turns help the retrieval, so "and how do I stop it?" still finds the right passages.
      const lastQuestion = [...turns].reverse().find((t) => t.role === "user")?.content ?? "";
      const sources = retrieve(buildChunks(report, policyText.current.text), `${lastQuestion} ${text}`);
      const reply = await send({ type: "chat/ask", question: text, history, sources, ...(choice && { choice }) });
      if (!reply) throw new Error("No answer");
      if (reply.ok) {
        const { text: answer, cited } = citations(reply.answer, sources);
        setTurns((t) => [...t, { role: "assistant", content: answer, sources: cited, via: reply.via }]);
      } else {
        setTurns((t) => [...t, { role: "error", content: reply.message }]);
      }
    } catch {
      setTurns((t) => [...t, { role: "error", content: "The question could not be sent" }]);
    } finally {
      setBusy(false);
    }
  }, [report, tabId, turns, busy, blocked, choice]);

  return { turns, busy, ask, clear: () => setTurns([]) };
}
