import { hostOf, isLocalHost } from "../../shared/domain";

const MAX_CHARS = 60_000;
const MIN_CHARS = 600;
const TIMEOUT_MS = 15_000;
const BLOCKS = "p,div,li,ul,ol,h1,h2,h3,h4,h5,h6,section,article,tr,td,th,br,dt,dd,blockquote";

export type PolicyPage = { url: string; text: string; links: string[] };

/** Readable text and links of a policy page. Null when there is too little to be a policy. */
export function extractPolicy(html: string, url: string): PolicyPage | null {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const links = new Set<string>();
  for (const a of doc.querySelectorAll("a[href]")) {
    try {
      const link = new URL(a.getAttribute("href") ?? "", url);
      if (/^https?:$/.test(link.protocol) && link.href.split("#")[0] !== url.split("#")[0]) links.add(link.href);
    } catch {
      // Malformed link in the page.
    }
  }
  doc.querySelectorAll("script,style,noscript,template,svg,iframe,nav,footer,form").forEach((n) => n.remove());
  // Without this, "…data.</p><p>We…" would run together and quotes would not match.
  doc.querySelectorAll(BLOCKS).forEach((n) => n.append(" "));
  doc.querySelectorAll("br").forEach((n) => n.replaceWith(" "));

  const clean = (n: Element | null) => (n?.textContent ?? "").replace(/\s+/g, " ").trim();
  const main = clean(doc.querySelector("main") ?? doc.querySelector("article"));
  const text = (main.length > 2000 ? main : clean(doc.body)).slice(0, MAX_CHARS);
  if (text.length < MIN_CHARS || !/privacy|personal (data|information)/i.test(text)) return null;
  return { url, text, links: [...links].filter((l) => l.length < 300) };
}

/** A page must not be able to point the extension at a machine on the user's own network. */
export function isSafeTarget(policyUrl: string, pageHost: string): boolean {
  const host = hostOf(policyUrl);
  return host !== null && (!isLocalHost(host) || host === pageHost);
}

/** "absent" only for a definite 404 or 410. A blocked or script-only page is "unreadable". */
async function fetchPolicy(url: string): Promise<PolicyPage | "absent" | "unreadable"> {
  try {
    const res = await fetch(url, { credentials: "omit", referrerPolicy: "no-referrer", signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (res.status === 404 || res.status === 410) return "absent";
    if (!res.ok || !/html/i.test(res.headers.get("content-type") ?? "")) return "unreadable";
    return extractPolicy(await res.text(), res.url || url) ?? "unreadable";
  } catch {
    return "unreadable";
  }
}

export type PolicyLookup =
  | { kind: "read"; page: PolicyPage }
  | { kind: "unreadable"; url: string }
  | { kind: "missing" };

/** Uses the link found on the page, then the two usual addresses. */
export async function findPolicy(origin: string, host: string, linked: string | null): Promise<PolicyLookup> {
  const guesses = [`${origin}/privacy`, `${origin}/privacy-policy`];
  let unreadable = linked;
  for (const url of linked ? [linked, ...guesses] : guesses) {
    if (!isSafeTarget(url, host)) continue;
    const page = await fetchPolicy(url);
    if (typeof page === "object") return { kind: "read", page };
    if (page === "unreadable") unreadable ??= url;
  }
  return unreadable ? { kind: "unreadable", url: unreadable } : { kind: "missing" };
}
