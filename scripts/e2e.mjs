// Loads dist/ into real Chrome and checks it against invented local sites.
// The AI call is replaced with a canned answer, so no key or network is needed.
import assert from "node:assert/strict";
import { launch } from "./chrome.mjs";
import { serveSample } from "./sample-site.mjs";

const { server, port } = await serveSample(0);
const at = (host, path = "/") => `http://${host}:${port}${path}`;

const app = await launch({ args: [`--host-resolver-rules=MAP *.permissionlens-a.com 127.0.0.1, MAP *.permissionlens-b.com 127.0.0.1, MAP *.permissionlens-c.com 127.0.0.1`] });
const { browser, worker, tabIdOf, openPopup, id } = app;
const text = (page) => page.evaluate(() => document.body.innerText);
const until = async (page, needle) => {
  await page.waitForFunction((n) => document.body.innerText.includes(n), { timeout: 10_000 }, needle)
    .catch(async () => { throw new Error(`Never saw "${needle}" in:\n${await text(page)}`); });
};
const click = (page, label) => page.evaluate((l) => [...document.querySelectorAll("button,summary")].find((b) => (b.ariaLabel ?? b.innerText).startsWith(l)).click(), label);
const step = async (name, run) => { await run(); console.log(`ok  ${name}`); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

try {
  const site = await browser.newPage();
  await site.goto(at("www.permissionlens-a.com"), { waitUntil: "load" });
  const tabId = await tabIdOf("permissionlens-a.com");
  let popup;

  await step("trackers, permission and HTTP are reported without a key", async () => {
    popup = await openPopup(tabId);
    await until(popup, "Policy not read");
    const t = await text(popup);
    // 100 - 2 ads x4 - 1 analytics x2 - location 10 - HTTP 30
    assert.match(t, /50\s*\/ 100/);
    await click(popup, "Behavior");
    const b = await text(popup);
    for (const s of ["Google", "Criteo", "Hotjar", "Before you did anything"]) assert.ok(b.includes(s), s);
  });

  await step("a request after a click is not penalized", async () => {
    await site.bringToFront();
    await site.click("#ask");
    await popup.bringToFront();
    await until(popup, "After you interacted");
  });

  await step("toolbar badge shows the grade", async () => {
    await sleep(500);
    assert.equal(await worker.evaluate((t) => chrome.action.getBadgeText({ tabId: t }), tabId), "F");
  });

  await step("a link that returns no page keeps the current report", async () => {
    await site.evaluate(() => { location.href = "/no-content"; });
    await sleep(800);
    assert.equal(await worker.evaluate((t) => chrome.action.getBadgeText({ tabId: t }), tabId), "F");
    await until(popup, "Criteo");
  });

  await step("a page that did not load is not graded", async () => {
    const broken = await browser.newPage();
    // Nothing listens on this port, so Chrome shows its error page.
    await broken.goto("http://closed.permissionlens-c.com:59999/").catch(() => {});
    await sleep(500); // goto gives up before the error page is in place.
    const failed = await openPopup(await tabIdOf("closed.permissionlens-c.com"));
    await until(failed, "This page did not load");
    assert.ok(!(await text(failed)).includes("/ 100"));
    await failed.close();
    await broken.close();
  });

  await step("the policy is read, checked and compared", async () => {
    await worker.evaluate(() => {
      const claim = (value, quote = null) => ({ value, quote });
      const answer = {
        summary: ["It collects your email address."],
        sharesWithThirdParties: claim("no", "We do not share your personal information with third parties."),
        sellsData: claim("no", "We never sell anything to anyone."), // invented on purpose
        usesAdvertisingTracking: claim("no", "We don't use advertising or cross-site tracking on our pages."),
        collectsLocation: claim("unclear"),
        dataCollected: [{ type: "Email address", quote: "We collect your email address" }],
        retention: { summary: "Twelve months", quote: "We keep your information for twelve months after your last visit" },
        userRights: [{ right: "Delete your account", quote: "You can ask us to delete your account at any time." }],
        optOut: [{ step: "Leave the newsletter", quote: "To opt out of our newsletter, use the choices page.", url: "https://invented.example/" }],
      };
      globalThis.fetch = async (url) => {
        return url.includes("openai.com") ? new Response("", { status: 429 })
          : new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(answer) } }] }));
      };
      return chrome.storage.local.set({ settings: { openai: { apiKey: "sk-test-fake", model: "m1" }, openrouter: { apiKey: "sk-or-test-fake", model: "m2" } } });
    });
    await site.reload({ waitUntil: "load" });
    await popup.reload();
    await until(popup, "Policy says no sharing");
    await until(popup, "20 / 100"); // 50 minus the mismatch cap of 30, with cached trackers counted
    const t = await text(popup);
    for (const s of ["Policy says no advertising tracking", "Asked for your location", "Exact quote from the policy"]) assert.ok(t.includes(s), s);
    await click(popup, "Policy");
    const p = await text(popup);
    for (const s of ["Privacy facts", "OpenRouter, m2 (OpenAI: rate limited", "1 claim could not be matched", "Leave the newsletter", "Contradicted by"]) assert.ok(p.includes(s), s);
    assert.ok(!p.includes("Open\n"), "invented opt-out link must not be shown");
  });

  await step("the overview counts sites, once each, and clears", async () => {
    await site.goto(at("www.permissionlens-b.com"), { waitUntil: "load" });
    await site.goto(at("www.permissionlens-b.com"), { waitUntil: "load" });
    await site.goto(at("www.permissionlens-c.com", "/clean.html"), { waitUntil: "load" });
    await sleep(600);
    await click(popup, "Your overview");
    await until(popup, "2 of 3 sites");
    await click(popup, "Google");
    await until(popup, "permissionlens-a.com, permissionlens-b.com");
    await click(popup, "Clear my overview");
    await until(popup, "This cannot be undone");
    await click(popup, "Clear");
    await until(popup, "Browse a few sites");
  });

  await step("the sample site shows a mismatch without a key", async () => {
    await worker.evaluate(() => chrome.storage.local.remove("settings"));
    await site.goto(at("localhost"), { waitUntil: "load" });
    const sample = await openPopup(tabId);
    await until(sample, "Policy says no sharing");
    assert.match(await text(sample), /50\s*\/ 100/);
    await worker.evaluate(() => chrome.storage.local.set({ settings: { openai: { apiKey: "sk-test-fake", model: "m1" }, openrouter: { apiKey: "", model: "m2" } } }));
  });

  await step("content scripts cannot read stored keys", async () => {
    assert.equal(await worker.evaluate(async () => (await chrome.storage.local.get("settings")).settings.openai.apiKey), "sk-test-fake");
    const leaked = await site.evaluate(() => typeof chrome !== "undefined" && Boolean(chrome.storage));
    assert.equal(leaked, false);
  });

  await step("settings page saves, masks and removes a key", async () => {
    const options = await browser.newPage();
    await options.goto(`chrome-extension://${id}/options.html`);
    await until(options, "Key saved");
    assert.ok(!(await options.content()).includes("sk-test-fake"));
    await options.type("#openai-key", "sk-test-fake-2222");
    await click(options, "Save");
    await options.waitForSelector('#openai-key[placeholder="Saved, ends in 2222"]');
    await click(options, "Remove key");
    await until(options, "Remove this key?");
    await click(options, "Remove");
    await until(options, "No key");
  });
  console.log("All end-to-end checks passed.");
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await app.close();
  server.close();
}
