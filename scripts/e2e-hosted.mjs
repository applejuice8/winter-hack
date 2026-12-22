// Checks an extension with no key of its own against the real shared server. The AI company is
// replaced with canned answers. Run `npm run build:server` first.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { rm } from "node:fs/promises";
import { launch } from "./chrome.mjs";
import { serveSample } from "./sample-site.mjs";
import { serveAi } from "./serve-ai.mjs";

const claim = (value, quote = null) => ({ value, quote });
const analysis = {
  summary: ["It collects your email address."],
  sharesWithThirdParties: claim("no", "We do not share your personal information with third parties."),
  sellsData: claim("unclear"), usesAdvertisingTracking: claim("unclear"), collectsLocation: claim("unclear"),
  dataCollected: [], retention: { summary: "", quote: null }, userRights: [], optOut: [],
};
globalThis.fetch = async (url, init) => {
  assert.equal(init.headers.Authorization, "Bearer sk-or-test-fake");
  const content = init.body.includes("<sources>") ? "It contacts advertising companies [S1]." : JSON.stringify(analysis);
  return new Response(JSON.stringify({ choices: [{ message: { content } }] }));
};
delete process.env.OPENAI_API_KEY;
process.env.OPENROUTER_API_KEY = "sk-or-test-fake";

const dir = "dist-hosted-test";
const ai = await serveAi(0);
const sample = await serveSample(0);
let app;
try {
  execFileSync("node", ["scripts/build.mjs"], { env: { ...process.env, OUT_DIR: dir, VITE_HOSTED_AI_URL: ai.url }, stdio: "inherit" });
  app = await launch({ dir, args: ["--host-resolver-rules=MAP *.permissionlens-a.com 127.0.0.1"] });
  const site = await app.browser.newPage();
  await site.goto(`http://www.permissionlens-a.com:${sample.port}/`, { waitUntil: "load" });
  const popup = await app.openPopup(await app.tabIdOf("permissionlens-a.com"));
  const until = (needle) => popup.waitForFunction((n) => document.body.innerText.includes(n), { timeout: 10_000 }, needle)
    .catch(async () => { throw new Error(`Never saw "${needle}" in:\n${await popup.evaluate(() => document.body.innerText)}`); });
  const click = (label) => popup.evaluate((l) => [...document.querySelectorAll("button")].find((b) => b.innerText.startsWith(l)).click(), label);

  await until("Policy says no sharing");
  await click("Policy");
  await until("Shared key: OpenRouter");
  console.log("ok  the policy is read without a key");
  await click("Ask");
  await until("The PermissionLens server passes your question");
  await click("Why did it get this grade?");
  await until("It contacts advertising companies [S1]");
  console.log("ok  the Ask tab answers without a key");
  const options = await app.browser.newPage();
  await options.goto(`chrome-extension://${app.id}/options.html`);
  await options.waitForFunction(() => document.body.innerText.includes("Everything works without a key"), { timeout: 5000 });
  console.log("ok  settings explain the shared service");
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await app?.close();
  ai.server.close();
  sample.server.close();
  await rm(dir, { recursive: true, force: true });
}
