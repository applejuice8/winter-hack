// Retrieval for the "Ask" tab. Pure functions, no browser APIs, so Vitest can test them.
// The passages are the report itself plus the policy text. Search is keyword scoring (BM25)
// on this device, so no extra API call is needed and nothing but the chosen passages leaves it.
import type { Report } from "./types";

export type Chunk = {
  label: string;
  text: string;
  /** Sent with every question, because a vague question such as "why is it unsafe?" shares no words with the details. */
  always?: boolean;
};
export type Source = { id: string; label: string; text: string };

const MAX_TEXT = 1500;
const ALWAYS_DEDUCTIONS = 3;
const POLICY_CHUNK = 900;

const STOP = new Set(
  "a an the and or but if of to in on at by for with from as is are was were be been it its this that these those do does did i me my we you your they them their he she not no so than then there here what which who whom how why when where can could should would will just about into over any all some more most also".split(" "),
);

function stem(word: string): string {
  let s = word.length > 3 && word.endsWith("s") && !word.endsWith("ss") ? word.slice(0, -1) : word;
  if (s.length > 5) s = s.replace(/(ing|ed)$/, "");
  return s.length > 3 ? s.replace(/e$/, "") : s;
}

function tokens(text: string): string[] {
  return (text.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter((w) => w.length > 1 && !STOP.has(w)).map(stem);
}

/** Cuts at sentence ends. A sentence is repeated at the start of the next piece so a claim is not split from its context. */
export function chunkPolicy(text: string): Chunk[] {
  const sentences = text.split(/(?<=[.!?])\s+/).filter(Boolean);
  const out: Chunk[] = [];
  let current: string[] = [];
  let size = 0;
  for (const sentence of sentences) {
    if (size + sentence.length > POLICY_CHUNK && current.length) {
      out.push({ label: "Privacy policy text", text: current.join(" ") });
      current = current.slice(-1);
      size = current[0]?.length ?? 0;
    }
    current.push(sentence.slice(0, POLICY_CHUNK));
    size += sentence.length;
  }
  if (current.length) out.push({ label: "Privacy policy text", text: current.join(" ") });
  return out;
}

const seconds = (ms: number) => (ms < 1000 ? "under a second" : `${Math.round(ms / 1000)} seconds`);

/**
 * Passages for one page. Nothing here names the page, its address or the user. Only the
 * tracking companies it contacted, counts, and the policy's own words.
 */
export function buildChunks(report: Report, policyText: string | null): Chunk[] {
  const { observed, score, policy, owner, partial } = report;
  const cut = (text: string) => text.slice(0, MAX_TEXT);
  const chunks: Chunk[] = [];

  const lines = score.deductions.map((d) => `${d.label}: ${d.points} points`);
  chunks.push({
    label: "Grade summary",
    always: true,
    text: cut([
      `Grade ${score.grade}, score ${score.score} out of 100.`,
      score.behaviorOnly ? "The policy was not compared, so the grade covers what the page did." : "",
      partial ? "Only part of the page was observed, so counts may be too low." : "",
      lines.length ? `Points taken off: ${lines.join("; ")}.` : "Nothing was taken off.",
      ...score.notes,
    ].filter(Boolean).join(" ")),
  });

  const biggest = [...score.deductions].sort((a, b) => a.points - b.points);
  for (const [i, d] of biggest.entries()) {
    chunks.push({ label: `Deduction: ${d.label}`, always: i < ALWAYS_DEDUCTIONS, text: cut(`${d.label} (${d.points} points). ${d.evidence} ${d.rule}`) });
  }

  for (const category of ["advertising", "analytics", "other"] as const) {
    const names = Object.entries(observed.companies).filter(([, c]) => c.category === category);
    if (names.length) {
      chunks.push({ label: `Tracking companies (${category})`, text: cut(`${category} companies the page contacted: ${names.map(([n, c]) => `${n} (${c.requests} requests)`).join(", ")}.`) });
    }
  }
  if (owner) chunks.push({ label: "Who runs the site", text: `The site is run by ${owner}, which also tracks people on other sites.` });

  if (observed.permissions.length) {
    const asks = observed.permissions.map((p) => `Asked for ${p.kind} ${seconds(p.atMs)} after loading, ${p.beforeInteraction ? "before any click or key press" : "after the visitor interacted"}.`);
    chunks.push({ label: "Permission requests", text: cut(asks.join(" ")) });
  }
  if (observed.cookies) {
    const c = observed.cookies;
    const long = c.overOneYear.slice(0, 5).map((x) => `${x.domain} (${x.days} days)`).join(", ");
    chunks.push({
      label: "Cookies",
      text: cut(`${c.thirdParty} outside cookies and ${c.firstParty} cookies from the site itself. ${c.longestThirdPartyDays === null ? "All outside cookies end when the browser closes." : `The longest outside cookie lasts ${c.longestThirdPartyDays} days.`}${long ? ` Outside cookies lasting over a year: ${long}.` : ""}`),
    });
  }
  chunks.push({ label: "Connection", text: observed.https ? "The page was served over HTTPS, so the connection is encrypted." : observed.local ? "The page runs on this computer, so encryption does not apply." : "The page was served over HTTP, so others on the network can read it." });

  if (policy.status === "ready") {
    const a = policy.result.analysis;
    const claim = (name: string, c: { value: string; quote: string | null }) => `${name}: ${c.value}${c.quote ? ` (“${c.quote}”)` : ""}.`;
    chunks.push({
      label: "Policy claims",
      text: cut([
        claim("Shares data with third parties", a.sharesWithThirdParties),
        claim("Sells data", a.sellsData),
        claim("Uses advertising tracking", a.usesAdvertisingTracking),
        claim("Collects location", a.collectsLocation),
        `Retention: ${a.retention.summary}${a.retention.quote ? ` (“${a.retention.quote}”)` : ""}.`,
      ].join(" ")),
    });
    const summary = a.summary.join(" ");
    const collected = a.dataCollected.map((d) => `${d.type} (“${d.quote}”)`).join("; ");
    if (summary || collected) chunks.push({ label: "Policy summary", text: cut(`${summary}${collected ? ` Data collected: ${collected}.` : ""}`) });
    if (a.userRights.length) chunks.push({ label: "Your rights under the policy", text: cut(a.userRights.map((r) => `${r.right} (“${r.quote}”)`).join("; ") + ".") });
    if (a.optOut.length) chunks.push({ label: "How to opt out", text: cut(a.optOut.map((o) => `${o.step} (“${o.quote}”)`).join("; ") + ".") });
  } else {
    chunks.push({ label: "Policy status", text: policy.status === "not-found" ? "No privacy policy was found." : "The privacy policy has not been read, so the report covers what the page did." });
  }

  if (policyText) chunks.push(...chunkPolicy(policyText));
  return chunks;
}

const K1 = 1.2;
const B = 0.75;

/** Required chunks first, then the best keyword matches. Ids are S1, S2 and so on. */
export function retrieve(chunks: Chunk[], question: string, limit = 9): Source[] {
  const query = [...new Set(tokens(question))];
  const docs = chunks.map((c) => tokens(`${c.label} ${c.text}`));
  const average = docs.reduce((n, d) => n + d.length, 0) / (docs.length || 1) || 1;
  const frequency = new Map<string, number>();
  for (const d of docs) for (const t of new Set(d)) frequency.set(t, (frequency.get(t) ?? 0) + 1);

  const score = (doc: string[]) => {
    let total = 0;
    for (const term of query) {
      const n = frequency.get(term) ?? 0;
      const tf = doc.filter((t) => t === term).length;
      if (!tf) continue;
      total += Math.log(1 + (docs.length - n + 0.5) / (n + 0.5)) * ((tf * (K1 + 1)) / (tf + K1 * (1 - B + (B * doc.length) / average)));
    }
    return total;
  };

  const required = chunks.filter((c) => c.always);
  const ranked = chunks
    .map((chunk, i) => ({ chunk, score: score(docs[i]!) }))
    .filter((r) => !r.chunk.always && r.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, Math.max(0, limit - required.length))
    .map((r) => r.chunk);
  return [...required, ...ranked].map(({ label, text }, i) => ({ id: `S${i + 1}`, label, text }));
}

/**
 * Keeps only citations that point at a passage that was sent. A made-up id would
 * otherwise look like evidence.
 */
export function citations(answer: string, sources: Source[]): { text: string; cited: Source[] } {
  const known = new Map(sources.map((s) => [s.id, s]));
  const cited: Source[] = [];
  const text = answer
    .replace(/\[\s*(S\d+(?:\s*,\s*S\d+)*)\s*\]/g, (_, list: string) => {
      const ids = list.split(/\s*,\s*/).filter((id) => known.has(id));
      for (const id of ids) if (!cited.some((s) => s.id === id)) cited.push(known.get(id)!);
      return ids.length ? `[${ids.join(", ")}]` : "";
    })
    .replace(/[ \t]+([.,;:!?])/g, "$1")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
  return { text, cited };
}
