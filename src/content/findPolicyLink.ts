const LABEL = /privacy|datenschutz|confidentialit|privacidad|privasi/i;
const NOT_POLICY = /settings|choices|preferences|do not sell|opt.?out|cookie|setting|centre|center/i;

function rate(a: HTMLAnchorElement): number {
  const text = (a.textContent ?? "").trim().replace(/\s+/g, " ");
  let path: string;
  try {
    const url = new URL(a.href);
    if (!/^https?:$/.test(url.protocol)) return 0;
    path = url.pathname + url.hash;
  } catch {
    return 0;
  }
  const inText = LABEL.test(text) && text.length < 80;
  const inPath = LABEL.test(path);
  if (!inText && !inPath) return 0;
  let score = (inText ? 3 : 0) + (inPath ? 2 : 0);
  if (/privacy (policy|notice|statement)/i.test(text)) score += 4;
  if (NOT_POLICY.test(text)) score -= 4;
  if (a.closest("footer")) score += 1;
  // Long slugs are usually news stories about privacy, not the policy.
  if (path.length > 70) score -= 3;
  return score;
}

/** The link most likely to be this site's privacy policy, or null. */
export function findPolicyLink(doc: ParentNode): string | null {
  let best: { href: string; score: number } | null = null;
  for (const a of doc.querySelectorAll<HTMLAnchorElement>("a[href]")) {
    const score = rate(a);
    if (score > (best?.score ?? 0)) best = { href: a.href, score };
  }
  return best?.href.split("#")[0] ?? null;
}
