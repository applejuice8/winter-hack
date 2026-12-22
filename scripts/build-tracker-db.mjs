// Builds src/data/trackers.json from DuckDuckGo data (CC BY-NC-SA 4.0).
//   domain_map.json           domain -> company
//   categorized_trackers.csv  domain -> categories, hand-reviewed by DuckDuckGo
//   extension-tds.json        adds trackers DuckDuckGo blocks but has not categorized
// Pass a folder to read those three files from disk instead of the network.
import { readFile, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";

const RADAR = "https://raw.githubusercontent.com/duckduckgo/tracker-radar/main/build-data";
const SOURCES = [
  `${RADAR}/generated/domain_map.json`,
  `${RADAR}/static/categorized_trackers.csv`,
  "https://staticcdn.duckduckgo.com/trackerblocking/v6/current/extension-tds.json",
];
const dir = process.argv[2];
const load = async (url) => {
  if (dir) return readFile(join(dir, basename(url)), "utf8").catch(() => readFile(join(dir, "tds.json"), "utf8"));
  const res = await fetch(url, { signal: AbortSignal.timeout(60_000) });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return res.text();
};
const [mapText, csv, tdsText] = await Promise.all(SOURCES.map(load));
const domainMap = JSON.parse(mapText);
const tds = JSON.parse(tdsText);

// Domains whose Radar categories would overstate what loading them means.
const OVERRIDES = {
  "googletagmanager.com": "analytics", // a tag loader; the ad domains it pulls in are counted themselves
  "chartbeat.com": "analytics",
  "google.com": "other", // also serves reCAPTCHA and sign-in
  "youtube.com": "other", // embedded video
};

function categorize(categories) {
  const has = (...names) => names.some((n) => categories.has(n));
  if (has("Ad Motivated Tracking")) return "advertising";
  if (has("CDN", "Consent Management Platform", "Non-Tracking")) return null;
  if (has("Analytics", "Audience Measurement", "Session Replay", "Third-Party Analytics Marketing")) return "analytics";
  if (has("Advertising", "Ad Fraud")) return "advertising";
  if (has("Action Pixels", "Social Network", "Social - Share", "Unknown High Risk Behavior", "Malware")) return "other";
  return null;
}

const [header, ...rows] = csv.trim().split(/\r?\n/).map((line) => line.split(",").map((c) => c.replace(/^"|"$/g, "")));
const trackers = {};
const reviewed = new Set();
for (const [domain, ...flags] of rows) {
  reviewed.add(domain);
  const category = categorize(new Set(header.slice(1).filter((_, i) => flags[i] && flags[i] !== "0")));
  if (category) trackers[domain] = category;
}
for (const [domain, t] of Object.entries(tds.trackers)) {
  if (!reviewed.has(domain) && t.default === "block") {
    trackers[domain] = categorize(new Set(t.categories ?? [])) ?? "other";
  }
}
Object.assign(trackers, OVERRIDES);

// Company -> domains is much smaller on disk than domain -> company.
const owners = {};
const add = (company, domain) => (owners[company] ??= new Set()).add(domain);
for (const [domain, { displayName, entityName }] of Object.entries(domainMap)) add(displayName || entityName, domain);
for (const domain of Object.keys(trackers)) {
  if (!domainMap[domain]) add(tds.trackers[domain]?.owner?.displayName ?? domain, domain);
}

const sorted = (o) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1)));
await writeFile(
  new URL("../src/data/trackers.json", import.meta.url),
  JSON.stringify({
    source: "DuckDuckGo Tracker Radar and extension blocklist, CC BY-NC-SA 4.0, https://github.com/duckduckgo/tracker-radar",
    trackers: sorted(trackers),
    owners: sorted(Object.fromEntries(Object.entries(owners).map(([k, v]) => [k, [...v].sort()]))),
  }) + "\n",
);
console.log(`${Object.keys(trackers).length} trackers, ${Object.keys(owners).length} companies`);
