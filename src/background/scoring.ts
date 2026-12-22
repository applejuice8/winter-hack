import type { Deduction, Grade, Observed, PolicyState, Score } from "../shared/types";
import { findMismatches, seconds } from "./mismatch";

const GRADES: [Grade, number][] = [["A", 90], ["B", 80], ["C", 70], ["D", 55], ["F", 0]];

export function gradeOf(score: number): Grade {
  return GRADES.find(([, min]) => score >= min)![0];
}

const MISMATCH_CAP = -30;

/** Pure and deterministic. See docs/SCORING.md. */
export function scorePage(observed: Observed, policy: PolicyState): Score {
  const deductions: Deduction[] = [];
  const deduct = (code: string, label: string, points: number, evidence: string, rule: string) => {
    if (points < 0) deductions.push({ code, label, points, evidence, rule });
  };

  const names = (ad: boolean) =>
    Object.entries(observed.companies).filter(([, c]) => (c.category === "advertising") === ad).map(([n]) => n);
  const ads = names(true);
  const others = names(false);
  deduct("B1", `Advertising companies (${ads.length})`, Math.max(-30, ads.length * -4), `${ads.join(", ")}.`,
    "Rule B1: −4 per advertising company, up to −30.");
  deduct("B2", `Analytics and other tracking companies (${others.length})`, Math.max(-15, others.length * -2), `${others.join(", ")}.`,
    "Rule B2: −2 per company, up to −15.");

  const early = observed.permissions.filter((p) => p.beforeInteraction);
  deduct("B3", "Permission asked before you did anything", Math.max(-20, early.length * -10),
    early.map((p) => `Asked for ${p.kind} ${seconds(p.atMs)} after the page started loading.`).join(" "),
    "Rule B3: −10 per permission requested before any click or key press, up to −20.");

  const long = observed.cookies?.overOneYear ?? [];
  deduct("B5", `Outside cookies lasting over a year (${long.length})`, Math.max(-10, long.length * -3),
    long.slice(0, 5).map((c) => `${c.name} from ${c.domain}, ${c.days} days`).join("; ") + ".",
    "Rule B5: −3 per outside cookie that lasts more than a year, up to −10.");

  if (!observed.https && !observed.local) {
    deduct("B6", "Page is not encrypted", -30, "The page was served over HTTP, so others on the network can read it.", "Rule B6: −30 for HTTP.");
  }

  const analysis = policy.status === "ready" ? policy.result.analysis : null;
  const notes: string[] = [];
  if (policy.status === "not-found") {
    deduct("P1", "No privacy policy found", -15, "No privacy policy link on the page, and none at /privacy or /privacy-policy.", "Rule P1: −15.");
  }
  if (analysis) {
    if (analysis.sellsData.value === "yes") {
      deduct("P2", "Policy says it sells personal data", -15, `“${analysis.sellsData.quote}”`, "Rule P2: −15.");
    }
    if (!analysis.retention.quote) {
      deduct("P3", "No retention period stated", -3, "No statement was found about how long data is kept.", "Rule P3: −3.");
    }
    if (!analysis.userRights.some((r) => /delet|eras|remov/i.test(`${r.right} ${r.quote}`))) {
      deduct("P4", "No way to delete your data described", -5, "No statement was found about deleting your data.", "Rule P4: −5.");
    }
    if (analysis.sharesWithThirdParties.value === "unclear") {
      notes.push("The policy is unclear about sharing data with third parties. That is not counted against the site.");
    }
  }

  const flags = findMismatches(observed, analysis);
  let budget = MISMATCH_CAP;
  for (const flag of flags) {
    flag.points = Math.max(budget, flag.points);
    budget -= flag.points;
    deduct(flag.code, flag.title, flag.points, `Policy: ${flag.quoted ? `“${flag.policySays}”` : flag.policySays} Site: ${flag.siteDoes}`,
      `Rule ${flag.code}: ${flag.severity.toLowerCase()} severity. Mismatches take off at most 30 in total.`);
  }

  const score = Math.max(0, 100 + deductions.reduce((sum, d) => sum + d.points, 0));
  return {
    score,
    grade: gradeOf(score),
    behaviorOnly: policy.status !== "ready" && policy.status !== "not-found",
    deductions,
    flags,
    notes,
  };
}
