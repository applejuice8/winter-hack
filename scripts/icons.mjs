// Renders public/icons/*.png from the lens mark.
import { launch } from "./chrome.mjs";
const { browser, close } = await launch({ extension: false });
const page = await browser.newPage();
for (const size of [16, 32, 48, 128]) {
  await page.setViewport({ width: size, height: size });
  await page.setContent(`<body style="margin:0"><svg width="${size}" height="${size}" viewBox="0 0 32 32" style="display:block" fill="none" stroke-linecap="round" stroke-linejoin="round">
    <rect width="32" height="32" rx="7" fill="#0f2a24"/><circle cx="14" cy="14" r="8" stroke="#eaf2ec" stroke-width="3"/><path d="m20 20 6.500 6.500" stroke="#eaf2ec" stroke-width="3.500"/><path d="m10.500 14.200 2.500 2.400 4.500-4.900" stroke="#4cc3a8" stroke-width="2.500"/></svg>`);
  await page.screenshot({ path: `public/icons/${size}.png`, omitBackground: true });
}
await close();
