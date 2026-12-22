import { expect, test } from "vitest";
import { gradeOf, scorePage } from "../src/background/scoring";
import { analysis, observed, ready } from "./helpers";

const ads = { A1: "advertising", A2: "advertising", A3: "advertising", A4: "advertising", A5: "advertising", A6: "advertising" } as const;
const stats = { S1: "analytics", S2: "analytics", S3: "analytics", S4: "analytics" } as const;
const NO_SHARE = "We do not share your personal information with third parties.";
const codes = (s: ReturnType<typeof scorePage>) => s.deductions.map((d) => d.code);

test("worked example in SCORING.md scores 53, grade F", () => {
  const s = scorePage(observed({ ...ads, ...stats }), ready(analysis({ sharesWithThirdParties: { value: "no", quote: NO_SHARE } })));
  expect(s.score).toBe(53);
  expect(s.grade).toBe("F");
  expect(s.flags[0]).toMatchObject({ code: "M1", policySays: NO_SHARE });
  expect(s.flags[0]!.siteDoes).toContain("A1");
});

test("a clean page is a behavior-only A until the policy is read", () => {
  expect(scorePage(observed(), { status: "pending" })).toMatchObject({ score: 100, grade: "A", behaviorOnly: true, deductions: [] });
});

test("grade boundaries", () => {
  expect([100, 90, 89, 80, 79, 70, 69, 55, 54, 0].map(gradeOf).join("")).toBe("AABBCCDDFF");
});

test("caps apply", () => {
  const many = Object.fromEntries(Array.from({ length: 40 }, (_, i) => [`c${i}`, i % 2 ? "advertising" : "analytics"] as const));
  const s = scorePage(observed(many), { status: "pending" });
  expect(s.deductions.map((d) => d.points)).toEqual([-30, -15]);
});

test("silence is not a claim, but is noted", () => {
  const s = scorePage(observed(ads), ready(analysis()));
  expect(s.flags).toEqual([]);
  expect(s.notes).toHaveLength(1);
});

test("M1 ignores companies in the 'other' category", () => {
  const s = scorePage(observed({ Captcha: "other" }), ready(analysis({ sharesWithThirdParties: { value: "no", quote: NO_SHARE } })));
  expect(s.flags).toEqual([]);
});

test("mismatches together take off at most 30", () => {
  const s = scorePage(
    observed({ Ad: "advertising" }, { permissions: [{ kind: "location", beforeInteraction: false, atMs: 5000 }] }),
    ready(analysis({ sharesWithThirdParties: { value: "no", quote: NO_SHARE }, usesAdvertisingTracking: { value: "no", quote: NO_SHARE } })),
  );
  expect(s.flags.map((f) => [f.code, f.points])).toEqual([["M1", -15], ["M2", -15], ["M3", 0]]);
  expect(s.score).toBe(100 - 4 - 30);
});

test("early permission requests are deducted, later ones are not", () => {
  const p = (beforeInteraction: boolean) => observed({}, { permissions: [{ kind: "camera", beforeInteraction, atMs: 400 }] });
  const early = scorePage(p(true), { status: "pending" });
  expect(codes(early)).toEqual(["B3"]);
  expect(early.flags[0]!.code).toBe("M4");
  expect(scorePage(p(false), { status: "pending" })).toMatchObject({ score: 100, flags: [] });
});

test("HTTP is penalized on the web but not on this computer", () => {
  expect(codes(scorePage(observed({}, { https: false }), { status: "pending" }))).toEqual(["B6"]);
  expect(codes(scorePage(observed({}, { https: false, local: true }), { status: "pending" }))).toEqual([]);
});

test("policy deductions", () => {
  const s = scorePage(observed(), ready(analysis({ sellsData: { value: "yes", quote: "we sell your data" }, retention: { summary: "", quote: null }, userRights: [] })));
  expect(codes(s)).toEqual(["P2", "P3", "P4"]);
  expect(scorePage(observed(), { status: "not-found" })).toMatchObject({ score: 85, behaviorOnly: false });
  expect(scorePage(observed(), { status: "unreadable", url: "x" })).toMatchObject({ score: 100, behaviorOnly: true });
});
