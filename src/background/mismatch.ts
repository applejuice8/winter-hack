import type { Flag, Observed, PolicyAnalysis } from "../shared/types";

const list = (names: string[], max = 6) =>
  names.length <= max ? names.join(", ") : `${names.slice(0, max).join(", ")} and ${names.length - max} more`;
const companies = (n: number) => `${n} ${n === 1 ? "company" : "companies"}`;
/** "0.0 s after" reads like an error, so say it in words. */
export const when = (ms: number) => ms < 100 ? "as soon as the page started loading" : `${(ms / 1000).toFixed(1)} s after the page started loading`;

/** Policy versus behavior. `analysis` must already have its quotes verified. */
export function findMismatches(observed: Observed, analysis: PolicyAnalysis | null): Flag[] {
  const flags: Flag[] = [];
  const all = Object.entries(observed.companies);
  const ads = all.filter(([, c]) => c.category === "advertising").map(([name]) => name);
  // "Other" trackers are left out: M1 is about advertising and analytics.
  const trackers = all.filter(([, c]) => c.category !== "other").map(([name]) => name);

  if (analysis) {
    const { sharesWithThirdParties: shares, usesAdvertisingTracking: adTracking, collectsLocation } = analysis;
    if (shares.value === "no" && shares.quote && trackers.length) {
      flags.push({
        code: "M1", severity: "High", points: -15, quoted: true, policySays: shares.quote,
        title: `Policy says no sharing, but the page contacts ${companies(trackers.length)}`,
        siteDoes: `Contacted advertising or analytics companies: ${list(trackers)}.`,
      });
    }
    if (adTracking.value === "no" && adTracking.quote && ads.length) {
      flags.push({
        code: "M2", severity: "High", points: -15, quoted: true, policySays: adTracking.quote,
        title: `Policy says no advertising tracking, but ${companies(ads.length)} loaded`,
        siteDoes: `Contacted advertising companies: ${list(ads)}.`,
      });
    }
    const location = observed.permissions.find((p) => p.kind === "location");
    if (location && collectsLocation.value !== "yes") {
      const denied = collectsLocation.value === "no" && collectsLocation.quote;
      flags.push({
        code: "M3", severity: "Medium", points: -8, quoted: Boolean(denied),
        policySays: denied || "No clear statement about location was found in the policy.",
        title: denied ? "Policy says no location, but the page asked for it" : "Asked for your location, but the policy does not clearly cover it",
        siteDoes: `Requested your location ${when(location.atMs)}.`,
      });
    }
  }

  const early = observed.permissions.filter((p) => p.beforeInteraction && p.kind !== "location");
  for (const p of early) {
    flags.push({
      code: "M4", severity: "Medium", points: 0, quoted: false,
      policySays: "Not a policy question. Sites should ask only when you use a feature that needs it.",
      title: `Asked for ${p.kind} before you did anything`,
      siteDoes: `Requested ${p.kind} ${when(p.atMs)}, before any click or key press.`,
    });
  }
  return flags;
}
