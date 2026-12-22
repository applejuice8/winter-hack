import type { Grade, Report } from "../shared/types";

export const WORD: Record<Grade, string> = {
  A: "Respects your privacy", B: "Mostly respectful", C: "Mixed", D: "Poor", F: "Very poor",
};
export const minus = (n: number) => String(n).replace("-", "−");
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export const shortUrl = (url: string) => url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
export const openTab = (url: string) => void chrome.tabs.create({ url });
export const openOptions = () => void chrome.runtime.openOptionsPage();

export function verdict({ observed, score, policy }: Report): string {
  const flag = score.flags[0];
  if (flag) return `${flag.title}.`;
  const all = Object.values(observed.companies);
  const ads = all.filter((c) => c.category === "advertising").length;
  const seen = all.length
    ? `${plural(all.length, "tracking company", "tracking companies")} contacted${ads ? `, ${ads} for advertising` : ""}.`
    : "No tracking companies were contacted.";
  if (policy.status === "not-found") return `${seen} No privacy policy was found.`;
  return seen;
}
