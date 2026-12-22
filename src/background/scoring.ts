import type { Deduction, Grade, PageCompany, PageCookies, Score } from "../shared/types";

const GRADES: [Grade, number][] = [["A", 90], ["B", 80], ["C", 70], ["D", 55], ["F", 0]];

export function gradeOf(score: number): Grade {
  return GRADES.find(([, min]) => score >= min)?.[0] ?? "F";
}

interface PageFacts {
  secure: boolean;
  companies: PageCompany[];
  cookies: PageCookies | null;
}

function listOf(items: string[], max = 12): string {
  const rest = items.length - max;
  return items.slice(0, max).join(", ") + (rest > 0 ? ` and ${rest} more.` : ".");
}

/** Behavior-only grade. The rules and point values are documented in docs/SCORING.md. */
export function scoreBehavior({ secure, companies, cookies }: PageFacts): Score {
  const deductions: Deduction[] = [];
  const names = (list: PageCompany[]) => listOf(list.map((c) => c.company));

  const ads = companies.filter((c) => c.category === "advertising");
  if (ads.length) {
    deductions.push({
      code: "B1",
      label: `Advertising companies (${ads.length})`,
      points: -Math.min(ads.length * 4, 30),
      evidence: names(ads),
      rule: "Rule B1: −4 per advertising company, up to −30.",
    });
  }

  const others = companies.filter((c) => c.category !== "advertising");
  if (others.length) {
    deductions.push({
      code: "B2",
      label: `Analytics and other tracking (${others.length})`,
      points: -Math.min(others.length * 2, 15),
      evidence: names(others),
      rule: "Rule B2: −2 per analytics or other tracking company, up to −15.",
    });
  }

  const long = cookies?.overOneYear ?? [];
  if (long.length) {
    deductions.push({
      code: "B5",
      label: `Tracking cookies kept over a year (${long.length})`,
      points: -Math.min(long.length * 3, 10),
      evidence: listOf(long.map((c) => `${c.name} (${c.domain})`)),
      rule: "Rule B5: −3 per cookie, up to −10.",
    });
  }

  if (!secure) {
    deductions.push({
      code: "B6",
      label: "Connection is not encrypted",
      points: -30,
      evidence: "This page loaded over HTTP, so others on the network can read it.",
      rule: "Rule B6: −30 for a page without HTTPS.",
    });
  }

  const score = Math.max(0, deductions.reduce((total, d) => total + d.points, 100));
  return { score, grade: gradeOf(score), deductions };
}
