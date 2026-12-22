import type { Flag, Report } from "../shared/types";

export const minus = (n: number) => String(n).replace("-", "−");
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
/** 2026-12-22 as a date people read. */
export const day = (iso: string) => new Date(`${iso}T00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
export const shortUrl = (url: string) => url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
export const openTab = (url: string) => void chrome.tabs.create({ url });
export const openOptions = () => void chrome.runtime.openOptionsPage();

/** A clear statement in the policy that the page went against. Other flags are only worth knowing. */
export const contradicts = (flag: Flag) => flag.quoted;

/** One visit cannot prove that a site respects you, so good grades only say what was seen. */
export function word({ observed, score: { grade } }: Report): string {
  if (grade === "C") return "Mixed";
  if (grade === "D") return "Poor";
  if (grade === "F") return "Very poor";
  if (!Object.keys(observed.companies).length) return "No outside tracking";
  return grade === "A" ? "Little outside tracking" : "Some outside tracking";
}

/** One sentence for the main reason behind the grade. */
export function verdict({ observed, score, policy, owner }: Report): string {
  const all = Object.values(observed.companies);
  const ads = all.filter((c) => c.category === "advertising").length;
  const companies = plural(all.length, "tracking company", "tracking companies");
  const against = score.flags.filter(contradicts).length;
  if (against) return `Contradicts its own policy in ${plural(against, "place")}${all.length ? ` and contacts ${companies}` : ""}.`;
  if (all.length) return ads === all.length ? `${plural(ads, "advertising company", "advertising companies")} contacted.` : `${companies} contacted${ads ? `, ${ads}\u00a0for\u00a0advertising` : ""}.`;
  const early = observed.permissions.find((p) => p.beforeInteraction);
  if (early) return `Asked for ${early.kind} before you did anything.`;
  if (owner) return `Run by ${owner}, which also tracks people on other sites.`;
  if (!observed.https && !observed.local) return "This page is not encrypted.";
  if (policy.status === "ready") return "Nothing it did goes against its policy.";
  if (policy.status === "not-found") return "No privacy policy was found.";
  return "No tracking companies were contacted.";
}

/** Read out by screen readers when the report changes. The score is left out until it stops moving. */
export function announce(report: Report | null | undefined): string {
  if (!report) return report === undefined ? "Checking" : "No website to check";
  if (report.problem) return "No grade, because the page is not open";
  const { score, policy, partial } = report;
  const grade = `Grade ${score.grade}, ${score.score} out of 100.`;
  switch (policy.status) {
    case "ready": return `Policy checked. ${grade} ${plural(score.flags.length, "finding")}.`;
    case "pending": return partial ? `${grade} Only part of this page was checked.` : `Grade ${score.grade} so far. Policy check in progress.`;
    case "not-found": return `${grade} No policy to compare.`;
    default: return `${grade} The policy was not checked.`;
  }
}
