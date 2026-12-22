import { expect, test } from "vitest";
import { verifyAnalysis } from "../src/background/verify";
import { analysis } from "./helpers";

const POLICY = "Privacy.  We don\u2019t share your   personal data with anyone. We collect your email address when you sign up. Visit our choices page to opt out of ads.";

test("quotes match despite whitespace, case and curly quotes", () => {
  const { analysis: a, dropped } = verifyAnalysis(
    analysis({ sharesWithThirdParties: { value: "no", quote: "we don't share your personal data with anyone." }, retention: { summary: "", quote: null }, userRights: [] }), POLICY, []);
  expect(a.sharesWithThirdParties.value).toBe("no");
  expect(dropped).toBe(0);
});

test("invented quotes become unclear or are dropped, and are counted", () => {
  const { analysis: a, dropped } = verifyAnalysis(
    analysis({ usesAdvertisingTracking: { value: "no", quote: "We never use advertising trackers." }, dataCollected: [
      { type: "Email", quote: "We collect your email address" }, { type: "Health", quote: "We collect your medical records" }] }), POLICY, []);
  expect(a.usesAdvertisingTracking).toEqual({ value: "unclear", quote: null });
  expect(a.dataCollected.map((d) => d.type)).toEqual(["Email"]);
  expect(dropped).toBe(4); // tracking, health, and the helper's retention and deletion quotes
});

test("a 'no' needs a quote that denies something", () => {
  const { analysis: a } = verifyAnalysis(analysis({ sellsData: { value: "no", quote: "We collect your email address when you sign up." } }), POLICY, []);
  expect(a.sellsData.value).toBe("unclear");
});

test("opt-out links must exist on the policy page", () => {
  const step = (url: string) => ({ step: "Opt out", quote: "Visit our choices page to opt out of ads.", url });
  const { analysis: a } = verifyAnalysis(analysis({ optOut: [step("https://x.example/choices"), step("https://evil.example/")] }), POLICY, ["https://x.example/choices"]);
  expect(a.optOut.map((o) => o.url)).toEqual(["https://x.example/choices", null]);
});
