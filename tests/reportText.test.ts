import { expect, test } from "vitest";
import { scorePage } from "../src/background/scoring";
import { pieces } from "../src/popup/pieces";
import { announce, verdict, word } from "../src/popup/text";
import type { Observed, PolicyState, Report } from "../src/shared/types";
import { analysis, observed, ready } from "./helpers";

const report = (seen: Observed, policy: PolicyState, extra: Partial<Report> = {}): Report => ({
  observed: seen, policy, score: scorePage(seen, policy), problem: null, owner: null, partial: false, policyUrl: null, ...extra,
});
const early = { kind: "notifications", atMs: 20, beforeInteraction: true } as const;
const noSharing = ready(analysis({ sharesWithThirdParties: { value: "no", quote: "We never share your data." } }));

test("good grades say what was seen, not that the site is respectful", () => {
  expect(word(report(observed(), { status: "pending" }))).toBe("No outside tracking");
  expect(word(report(observed({ S1: "analytics" }), ready(analysis())))).toBe("Little outside tracking");
  expect(word(report(observed({ A1: "advertising", A2: "advertising", A3: "advertising" }), ready(analysis())))).toBe("Some outside tracking");
});

test("the headline gives the main reason, not the smallest one", () => {
  const page = observed({ A1: "advertising", S1: "analytics" }, { permissions: [early] });
  expect(verdict(report(page, { status: "pending" }))).toBe("2 tracking companies contacted, 1\u00a0for\u00a0advertising.");
  expect(verdict(report(page, noSharing))).toBe("Contradicts its own policy in 1 place and contacts 2 tracking companies.");
  expect(verdict(report(observed({}, { permissions: [early] }), { status: "pending" }))).toBe("Asked for notifications before you did anything.");
  expect(verdict(report(observed(), { status: "pending" }, { owner: "Google" }))).toContain("Run by Google");
  expect(verdict(report(observed({}, { https: false }), ready(analysis())))).toBe("This page is not encrypted.");
  expect(verdict(report(observed(), ready(analysis())))).toBe("Nothing it did goes against its policy.");
});

test("an early permission request alone is not called a contradiction", () => {
  expect(verdict(report(observed({ A1: "advertising" }, { permissions: [early] }), ready(analysis())))).not.toContain("Contradicts");
});

test("score bar pieces fill the whole bar and small ones stay visible", () => {
  const { score } = report(observed({ S1: "analytics", ...Object.fromEntries(Array.from({ length: 9 }, (_, i) => [`A${i}`, "advertising"])) }, { permissions: [early] }), { status: "pending" });
  const parts = pieces(score);
  expect(parts.map((p) => p.code)).toEqual(score.deductions.map((d) => d.code));
  expect(parts[0]!.start).toBe(score.score);
  expect(parts.at(-1)!.start + parts.at(-1)!.size).toBeCloseTo(100);
  expect(Math.min(...parts.map((p) => p.size))).toBeGreaterThan(3);
  expect(pieces(report(observed(), { status: "pending" }).score)).toEqual([]);
});

test("the announcement holds back the score while the policy is still being read", () => {
  expect(announce(report(observed(), { status: "pending" }))).toBe("Grade A so far. Policy check in progress.");
  expect(announce(report(observed(), ready(analysis())))).toBe("Policy checked. Grade A, 100 out of 100. 0 findings.");
});
