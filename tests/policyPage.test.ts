// @vitest-environment happy-dom
import { afterEach, expect, test, vi } from "vitest";
import { findPolicyLink } from "../src/content/findPolicyLink";
import { extractPolicy, findPolicy, isSafeTarget } from "../src/popup/policy/readPolicy";

const long = "<p>We respect your privacy and explain our practices in this document.</p>".repeat(15);

test("finds the policy link, not a settings link or a news story", () => {
  document.body.innerHTML = `<a href="https://n.com/2026/12/22/why-privacy-matters-more-than-ever-in-a-connected-world-of-devices-and-things">Why privacy matters</a>
    <a href="https://n.com/privacy-settings">Privacy settings</a><footer><a href="https://n.com/legal/privacy#top">Privacy Policy</a></footer>`;
  expect(findPolicyLink(document)).toBe("https://n.com/legal/privacy");
  document.body.innerHTML = `<a href="/about">About</a><a href="javascript:privacy()">Privacy</a>`;
  expect(findPolicyLink(document)).toBeNull();
});

test("extracts text without scripts or navigation, keeps words apart, resolves links", () => {
  const page = extractPolicy(`<nav>Menu item</nav><script>var x="hidden"</script><p>We keep data.</p><p>We delete it.</p>${long}<a href="/opt-out">Opt out</a><footer>Foot</footer>`, "https://n.com/privacy");
  expect(page?.text).toContain("We keep data. We delete it.");
  expect(page?.text).not.toMatch(/Menu item|hidden|Foot/);
  expect(page?.links).toEqual(["https://n.com/opt-out"]);
  expect(extractPolicy("<div id=app></div>", "https://n.com/privacy")).toBeNull();
});

test("pages cannot aim the fetch at the local network", () => {
  expect(isSafeTarget("http://192.168.0.1/privacy", "n.com")).toBe(false);
  expect(isSafeTarget("file:///etc/privacy", "n.com")).toBe(false);
  expect(isSafeTarget("https://policies.google.com/privacy", "youtube.com")).toBe(true);
});

afterEach(() => vi.unstubAllGlobals());
test("only a definite 404 counts as no policy", async () => {
  const reply = (status: number) => vi.stubGlobal("fetch", async () => new Response("", { status, headers: { "content-type": "text/html" } }));
  reply(404);
  expect(await findPolicy("https://n.com", "n.com", null)).toEqual({ kind: "missing" });
  reply(403);
  expect((await findPolicy("https://n.com", "n.com", null)).kind).toBe("unreadable");
});
