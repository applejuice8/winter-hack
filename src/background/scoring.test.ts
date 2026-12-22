import { describe, expect, it } from "vitest";
import type { PageCompany, TrackerCategory } from "../shared/types";
import { gradeOf, scoreBehavior } from "./scoring";

const companies = (ads: number, analytics: number): PageCompany[] => {
  const make = (n: number, category: TrackerCategory) =>
    Array.from({ length: n }, (_, i) => ({
      company: `${category} ${i}`,
      category,
      domains: [],
      requests: 1,
    }));
  return [...make(ads, "advertising"), ...make(analytics, "analytics")];
};
const page = { secure: true, companies: [], cookies: null };

describe("scoreBehavior", () => {
  it("gives a clean page 100", () => {
    expect(scoreBehavior(page)).toEqual({ score: 100, grade: "A", deductions: [] });
  });

  it("matches the behavior part of the worked example in SCORING.md", () => {
    const result = scoreBehavior({ ...page, companies: companies(6, 4) });
    expect(result.deductions.map((d) => [d.code, d.points])).toEqual([["B1", -24], ["B2", -8]]);
    expect([result.score, result.grade]).toEqual([68, "D"]);
  });

  it("caps each deduction", () => {
    const overOneYear = Array.from({ length: 9 }, (_, i) => ({ name: `c${i}`, domain: "ads.com" }));
    const result = scoreBehavior({
      secure: false,
      companies: companies(50, 50),
      cookies: { count: 9, longestDays: 400, overOneYear },
    });
    expect(result.deductions.map((d) => d.points)).toEqual([-30, -15, -10, -30]);
    expect([result.score, result.grade]).toEqual([15, "F"]);
  });

  it("puts grade boundaries where SCORING.md says", () => {
    expect([90, 89, 80, 79, 70, 69, 55, 54].map(gradeOf).join("")).toBe("ABBCCDDF");
  });
});
