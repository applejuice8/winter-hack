// Starts the installed Chrome with a throwaway profile and dist/ loaded.
import { existsSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import puppeteer from "puppeteer-core";

const CANDIDATES = [
  process.env.CHROME_PATH,
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "/usr/bin/google-chrome",
];

export async function launch({ args = [], extension = true, dir = "dist", ...options } = {}) {
  const executablePath = CANDIDATES.find((p) => p && existsSync(p));
  if (!executablePath) throw new Error("Chrome not found. Set CHROME_PATH.");
  const userDataDir = await mkdtemp(join(tmpdir(), "permissionlens-"));
  const browser = await puppeteer.launch({
    executablePath, userDataDir, pipe: true, enableExtensions: extension,
    args: ["--no-first-run", "--no-default-browser-check", ...args], ...options,
  });
  const close = async () => {
    await browser.close();
    await rm(userDataDir, { recursive: true, force: true, maxRetries: 5 });
  };
  if (!extension) return { browser, close };
  const { id } = await browser.installExtension(resolve(dir));
  const target = await browser.waitForTarget((t) => t.type() === "service_worker" && t.url().includes(id), { timeout: 15_000 });
  const worker = await target.worker();
  // Content scripts and request listeners take a moment to register after installing.
  await new Promise((r) => setTimeout(r, 1500));
  const tabIdOf = (match) => worker.evaluate(async (m) => (await chrome.tabs.query({})).find((t) => t.url?.includes(m))?.id, match);
  const openPopup = async (tabId) => {
    const popup = await browser.newPage();
    await popup.setViewport({ width: 400, height: 600, deviceScaleFactor: 2 });
    await popup.goto(`chrome-extension://${id}/popup.html?tabId=${tabId}`);
    return popup;
  };
  return { browser, close, id, worker, tabIdOf, openPopup };
}
