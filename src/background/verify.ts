import type { Claim, PolicyAnalysis } from "../shared/types";

/** Whitespace, case and typographic punctuation do not change what a quote says. */
export function normalize(text: string): string {
  return text
    .normalize("NFKC")
    .replace(/[\u2018\u2019\u201B\u2032]/g, "'")
    .replace(/[\u201C\u201D\u2033]/g, '"')
    .replace(/[\u2010-\u2015\u2212]/g, "-")
    .replace(/[\u00AD\u200B-\u200D\uFEFF]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

const MIN_QUOTE = 12;
const NEGATION = /\b(not|never|no|none|neither|nor|without|cannot)\b|n't\b/;

/** Drops every claim whose quote is not in the policy, and counts what was dropped. */
export function verifyAnalysis(raw: PolicyAnalysis, policyText: string, links: string[]) {
  const text = normalize(policyText);
  const allowed = new Set(links);
  let dropped = 0;

  const found = (quote: string | null): quote is string => {
    if (!quote) return false;
    const q = normalize(quote).replace(/^["']+|["']+$/g, "");
    return q.length >= MIN_QUOTE && text.includes(q);
  };
  const keep = <T extends { quote: string }>(items: T[]) =>
    items.filter((item) => {
      if (found(item.quote)) return true;
      dropped += 1;
      return false;
    });
  const claim = (c: Claim): Claim => {
    if (c.value === "unclear") return { value: "unclear", quote: null };
    // "No" is what triggers a mismatch, so its quote must actually deny something.
    if (found(c.quote) && (c.value === "yes" || NEGATION.test(normalize(c.quote)))) return c;
    dropped += 1;
    return { value: "unclear", quote: null };
  };

  const retentionOk = found(raw.retention.quote);
  if (raw.retention.quote && !retentionOk) dropped += 1;

  const analysis: PolicyAnalysis = {
    summary: raw.summary,
    sharesWithThirdParties: claim(raw.sharesWithThirdParties),
    sellsData: claim(raw.sellsData),
    usesAdvertisingTracking: claim(raw.usesAdvertisingTracking),
    collectsLocation: claim(raw.collectsLocation),
    dataCollected: keep(raw.dataCollected),
    retention: retentionOk ? raw.retention : { summary: "", quote: null },
    userRights: keep(raw.userRights),
    // A link is shown only if it is on the policy page, so the AI cannot invent one.
    optOut: keep(raw.optOut).map((o) => ({ ...o, url: o.url && allowed.has(o.url) ? o.url : null })),
  };
  return { analysis, dropped };
}
