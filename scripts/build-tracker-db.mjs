// Downloads DuckDuckGo's tracker blocklist (built from Tracker Radar) and trims it
// to what the extension needs. The result is committed, so a normal build is offline.
import { mkdir, writeFile } from "node:fs/promises";

const SOURCE = "https://staticcdn.duckduckgo.com/trackerblocking/v6/current/extension-tds.json";
const OUT = new URL("../src/data/trackers.json", import.meta.url);

// Names people recognise, where the list uses an old or legal one.
const RENAME = {
  Facebook: "Meta",
  "Facebook, Inc.": "Meta",
  Twitter: "X (Twitter)",
  "Twitter, Inc.": "X (Twitter)",
  ByteDance: "TikTok",
  "Verizon Media": "Yahoo",
  "Amazon.com": "Amazon",
  "The Nielsen Company": "Nielsen",
};
const LEGAL_SUFFIX =
  /,?\s+(inc|incorporated|llc|ltd|limited|corp|corporation|gmbh|ag|sa|s\.a|s\.l|bv|b\.v|srl|plc|technologies)\.?$/i;

function tidy(name) {
  let out = name;
  while (LEGAL_SUFFIX.test(out)) out = out.replace(LEGAL_SUFFIX, "");
  return RENAME[name] ?? RENAME[out] ?? out;
}

function categoryOf(categories = []) {
  const has = (...names) => names.some((n) => categories.includes(n));
  // Tag managers load other tools. If one loads ads, the ad domain is seen separately.
  if (has("Tag Manager")) return "analytics";
  if (has("Ad Motivated Tracking")) return "advertising";
  if (has("Analytics", "Audience Measurement", "Session Replay")) return "analytics";
  if (has("Advertising", "Action Pixels")) return "advertising";
  if (has("Third-Party Analytics Marketing")) return "analytics";
  return "other";
}

const response = await fetch(SOURCE);
if (!response.ok) throw new Error(`Download failed: HTTP ${response.status}`);
const tds = await response.json();

const parentOf = {};
for (const { owner } of Object.values(tds.trackers)) {
  if (owner?.ownedBy) parentOf[owner.name] = owner.ownedBy;
}
const companyOf = (entity) => {
  const top = parentOf[entity] ?? entity;
  return tidy(tds.entities[top]?.displayName ?? top);
};

const trackers = {};
for (const [domain, t] of Object.entries(tds.trackers)) {
  const block = t.default === "block";
  // First match wins. "!" marks a URL that is not tracking. Per-site exceptions are dropped:
  // they exist so that blocking does not break pages, and we only observe.
  let rules = (t.rules ?? [])
    .filter((r) => !r.options)
    .map((r) => (r.action === "ignore" ? "!" : "") + r.rule);
  if (block && !rules.some((r) => r.startsWith("!"))) rules = [];
  if (!block && !rules.some((r) => !r.startsWith("!"))) continue;

  trackers[domain] = {
    company: companyOf(t.owner.name),
    category: categoryOf(t.categories),
    ...(block && { block: true }),
    ...(rules.length && { rules }),
  };
}

const owners = {};
for (const [domain, entity] of Object.entries(tds.domains)) owners[domain] = companyOf(entity);

if (Object.keys(trackers).length < 500 || trackers["doubleclick.net"]?.company !== "Google") {
  throw new Error("The downloaded list looks wrong. src/data/trackers.json was not changed.");
}

await mkdir(new URL(".", OUT), { recursive: true });
await writeFile(OUT, JSON.stringify({ source: SOURCE, trackers, owners }) + "\n");
console.log(`${Object.keys(trackers).length} tracker domains, ${Object.keys(owners).length} owned domains`);
