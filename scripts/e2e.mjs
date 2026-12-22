// Builds the extension without the shared server, loads it into real Chrome and checks it against invented local sites.
// The AI call is replaced with a canned answer, so no key or network is needed.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { rm } from "node:fs/promises";
import { launch } from "./chrome.mjs";
import { serveSample } from "./sample-site.mjs";

const { server, port } = await serveSample(0);
const at = (host, path = "/") => `http://${host}:${port}${path}`;

const dir = "dist-e2e-test";
execFileSync("node", ["scripts/build.mjs"], { env: { ...process.env, OUT_DIR: dir, VITE_HOSTED_AI_URL: "" }, stdio: "ignore" });
const app = await launch({ dir, args: [`--host-resolver-rules=MAP *.permissionlens-a.com 127.0.0.1, MAP *.permissionlens-b.com 127.0.0.1, MAP *.permissionlens-c.com 127.0.0.1`] });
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
      globalThis.calls = [];
      globalThis.fetch = async (url, init) => {
        globalThis.calls.push(url);
        const reply = (body, status = 200) => new Response(JSON.stringify(body), { status });
        // Listing models is what the Ask tab uses to check a model. It must never reach a chat endpoint.
        if (url.endsWith("/key")) return reply({ data: {} });
        if (url.endsWith("/models")) {
          return url.includes("openai.com") ? reply({ data: [{ id: "gpt-6-luna" }, { id: "text-embedding-3-small" }] })
            : reply({ data: [{ id: "m2", pricing: { prompt: "0.000001", completion: "0.000002" } }] });
        }
        if (url.includes("openai.com")) return new Response("", { status: 429 });
        // The Ask tab sends its passages in <sources>. Keep what was sent so the test can check it.
        const asking = String(init?.body).includes("<sources>");
        if (asking) globalThis.lastQuestion = String(init.body);
        const content = asking ? "It contacts advertising companies [S1], and a made-up source [S99]." : JSON.stringify(answer);
        return reply({ choices: [{ message: { content } }] });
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

  await step("the Ask tab answers from the report and sends no page address", async () => {
    await click(popup, "Ask");
    await until(popup, "Ask about this report");
    // The settings name the model "m1", which OpenAI's list does not contain, so asking is off.
    await until(popup, "m1 is not in OpenAI's model list");
    // Choose OpenRouter. Its model "m2" is listed, with its price.
    await click(popup, "OpenRouter");
    await until(popup, "Found in OpenRouter's model list");
    assert.ok((await text(popup)).includes("$1.00 in / $2.00 out per 1M tokens"), "price is shown");
    await click(popup, "Why did it get this grade?");
    await until(popup, "Based on 1 passage");
    const t = await text(popup);
    assert.ok(t.includes("It contacts advertising companies [S1]"), "answer is shown");
    assert.ok(!t.includes("S99"), "a citation to a passage that was not sent is removed");
    const sent = await worker.evaluate(() => globalThis.lastQuestion);
    assert.ok(sent.includes("Grade F"), "the grade passage is sent");
    assert.ok(!/localhost|permissionlens-/.test(sent), "no page address is sent");
    // The policy reading made chat calls earlier. Only what happened once the Ask tab opened counts.
    const calls = await worker.evaluate(() => globalThis.calls.slice(globalThis.calls.findIndex((u) => u.endsWith("/models"))));
    assert.deepEqual(calls.slice(0, 3), ["https://api.openai.com/v1/models", "https://openrouter.ai/api/v1/models", "https://openrouter.ai/api/v1/key"], "models are listed, not tried");
    assert.equal(calls.filter((u) => u.includes("chat/completions")).length, 1, "only the question reached a chat endpoint");
    await click(popup, "Report");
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
  await rm(dir, { recursive: true, force: true });
  server.close();
}
