# Design and Task Split: Final Feature Set

**Status:** built, using the recommendations for D1 to D3 in section 1. The other documents now describe the result.
**Adds to:** `PRD.md`, `ARCHITECTURE.md`, `SCORING.md` and `PLAN.md`. This document does not edit them. Where it proposes something different, it says so.

## 1. Decisions needed before we build

| # | Decision | Recommendation |
|---|---|---|
| D1 | `PRD.md` cuts "local visit history" and `AGENTS.md` lists it as out of scope. The Overview (F11) needs a small version of it. | Approve, with the limits in section 4.4: site names only, on the device, clearable. |
| D2 | "How to opt out" is in our pitch but is not a feature in `PRD.md`. | Add it as F13. |
| D3 | If you are on YouTube, does Google count as an outside company? By domain it does, by owner it does not. `SCORING.md` does not say. | No. Ignore companies that own the site, in both the grade and the Overview, so the two always agree. |
| D4 | Who takes which package in section 5. | Fill in the names during review. |

## 2. What we are building

PermissionLens is a Chrome extension that turns a site's privacy policy into a simple "nutrition label" (what is collected, who receives it, how to opt out), checks it against what the site really does, and shows how widely you are tracked across all the sites you visit.

| View | Question it answers | Features |
|---|---|---|
| **This site** | Should I give this site my data? | F1 to F10, F13 |
| **Overview** | How many sites are sending my data to trackers, and who sees me most? | F11, F12 |

### Final feature list

F1 to F10 are unchanged from `PRD.md`.

| ID | Feature | Status |
|---|---|---|
| F1 | Third-party request observation, by company | In PRD |
| F2 | Cookie summary for the current site | In PRD |
| F3 | Permission-request detection | In PRD |
| F4 | Privacy policy discovery | In PRD |
| F5 | AI policy summary with verified quotes | In PRD |
| F6 | Policy versus behavior mismatches | In PRD |
| F7 | Rule-based grade, A to F | In PRD |
| F8 | Options page | In PRD |
| F9 | OpenAI to OpenRouter fallback | In PRD |
| F10 | Policy summary cache | In PRD |
| **F11** | **Site count:** how many visited sites contacted tracking companies, from install onwards | New |
| **F12** | **Existing trackers:** tracking companies that already have cookies in this browser | New |
| **F13** | **Opt-out steps:** how to opt out, according to the policy, with a quote | New |

**Non-goals:** blocking trackers, deleting cookies, counting visits from before install, syncing between devices, changing the grade based on the Overview.

## 3. Approaches considered for the Overview

| Approach | Result |
|---|---|
| **A. Count it ourselves (chosen).** Save which tracking companies each site contacts, and read existing cookies for a day-one number. | Reuses the F1 tracker data and needs no new permissions. The site count starts at zero. |
| **B. Read it from Google.** | Rejected. We found no public API that lists a personal account's connected apps, and that page shows apps linked to Google, not sites that track you. Google's Data Portability API has no matching data type and requires app verification. Extensions cannot request access to `chrome://` settings pages. |
| **C. Read Chrome history.** | Rejected. It shows visits, not trackers, and adds the install warning "Read and change your browsing history on all signed-in devices". |

F11 and F12 answer different questions, so they are shown as two separate numbers and never added together:

| | F11 Site count | F12 Existing trackers |
|---|---|---|
| Works on day one | No, starts at 0 | Yes |
| Shows which website | Yes | Usually not |
| Source | Requests seen while browsing | Cookies already in the browser |
| Misses | Anything before install | Trackers with no cookie, or whose cookies expired or were cleared |

## 4. Overview design (F11, F12)

### 4.1 What the user sees

The existing Report, Behavior and Policy tabs all describe the current site. The Overview describes every site, so it opens from a button in the popup header, next to settings, with a back button. All numbers below are examples.

```
+------------------------------------------+
| <- Back              Your overview       |
|                                          |
|  19 of 23 sites                          |
|  contacted tracking companies            |
|  Counting since 22 Dec 2026              |
|                                          |
|  WHO SEES YOU MOST                       |
|  Google                     17 sites  v  |
|  Meta                        9 sites  v  |
|  Criteo                      6 sites  v  |
|                                          |
|  ALREADY IN YOUR BROWSER                 |
|  41 tracking companies have cookies   v  |
|                                          |
|  Stored only on this device.             |
|  [ Clear my overview ]                   |
+------------------------------------------+
```

- Expanding a company lists the sites where it was seen. That list is the evidence for the number.
- **Empty state:** "Browse a few sites and your overview will fill in." F12 still shows its number.
- **Wording:** say "contacted tracking companies", never "is collecting your data". We can see the request, not what the company does with it.

### 4.2 How it works

```mermaid
flowchart LR
  WR["webRequest events"] --> TS["tabState.ts<br/>current site (F1)"]
  TS -- "site visited / new company seen" --> SL["siteLedger.ts"]
  SL <--> ST[("chrome.storage.local")]
  CK["chrome.cookies"] --> CS["cookieScan.ts"]
  TR["trackers.ts"] --> TS
  TR --> CS
  SL --> OV["Overview in popup"]
  CS --> OV
```

**F11, site count**
1. When a page's main request completes, record the site. Sites with no trackers are recorded too, because they are part of the "of 23".
2. When a tracking company is first seen on that page, add it to the site's record. Create the record if it does not exist yet, because a tracker can load before the page finishes. Skip companies that own the site (D3).
3. A site is its registrable domain from `tldts`, so `news.example.com` and `www.example.com` count once.
4. Ignore anything that is not `http` or `https`, plus localhost, IP addresses, requests with no tab, and prerendered pages.
5. Count only companies with a tracking category. Content delivery networks and similar services do not count.

**F12, existing trackers**
1. When the Overview opens, call `chrome.cookies.getAll({})`.
2. Look up each cookie's domain in `trackers.json` and group by company.
3. Show the result and discard it. Cookie names and values are never stored or logged.

### 4.3 Shared types and messages

These go in `src/shared/` first, so all four packages can work at the same time.

```ts
type TrackerCategory = "advertising" | "analytics" | "other";
type TrackerMatch = { company: string; category: TrackerCategory };

// trackers.ts: null when the domain is unknown or is not a tracker
declare function lookupTracker(domain: string): TrackerMatch | null;
// owner of any known domain, tracker or not (needed for D3)
declare function lookupOwner(domain: string): string | null;

// chrome.storage.local, key "siteLedger", validated with zod on read
type SiteLedger = {
  version: 1;
  startedAt: string;                     // YYYY-MM-DD
  sites: Record<string, {                // key: registrable domain
    firstSeen: string;                   // YYYY-MM-DD
    lastSeen: string;                    // YYYY-MM-DD
    companies: Record<string, TrackerCategory>;
  }>;
};

// siteLedger.ts: called by tabState.ts
declare function recordVisit(site: string): Promise<void>;
declare function recordCompany(site: string, match: TrackerMatch): Promise<void>;

type OverviewData = {
  startedAt: string;
  sitesVisited: number;
  sitesWithTrackers: number;
  topCompanies: { company: string; sites: string[] }[];         // most sites first
  cookieCompanies: { company: string; cookieCount: number }[];
};

type OverviewRequest = { type: "overview/get" } | { type: "overview/clear" };
```

F13 adds one field to `PolicyAnalysis` in `ARCHITECTURE.md`:

```ts
optOut: { step: string; quote: string; url: string | null }[];
```

The existing quote check applies to it. A `url` is shown only if that link appears in the fetched policy page, so the AI cannot invent one. If the policy gives no steps, show "This policy does not say how to opt out."

"Who receives it" on the label needs no new field. It combines the companies observed on the page (F1) with the policy's `sharesWithThirdParties` claim.

### 4.4 Privacy rules

- Store site names, company names and dates only. Never store full URLs, page titles, search terms or cookie values.
- Nothing from the Overview leaves the device or is sent to the AI.
- Set `"incognito": "not_allowed"` in the manifest, so private browsing is never recorded.
- Call `chrome.storage.local.setAccessLevel({ accessLevel: "TRUSTED_CONTEXTS" })` at startup. By default content scripts can read this storage, which also holds the API keys.
- "Clear my overview" deletes the list and restarts the count from today. It does not delete cookies, and the UI says so.

### 4.5 Reliability

- Several tabs can write at once, so `siteLedger.ts` puts writes in a queue. Without it, one tab can overwrite another's update.
- Write only when something is new: a site, a company, or a date. Save at once, because Chrome can stop the service worker at any time.
- If the stored data fails validation, start a new list instead of crashing.
- If the cookie scan fails, hide that section and still show the site count.

### 4.6 Known limits

- The site count starts at install.
- A request that finishes late can be credited to the next page opened in the same tab.
- F12 misses partitioned cookies, and tracker cookies saved under the site's own domain (such as Google Analytics).
- F12 cannot tell a tracker's cookie from one set when you visited that company directly.
- Server-side tracking cannot be seen from a browser.

## 5. Task split

There are four packages. Each file has one owner, to avoid merge conflicts. Stage numbers and times come from `PLAN.md`. New work is marked "new" and has no estimate yet.

| Package | Owner | Covers | `PLAN.md` time |
|---|---|---|---|
| 1. Foundation and tracking | [name] | F1, F2, setup, demo data | 3 h 45 min |
| 2. Policy and AI | [name] | F4, F5, F8, F9, F10, F13 | 2 h 30 min + new |
| 3. Permissions, grading and submission | [name] | F3, F6, F7, video | 4 h 15 min |
| 4. Popup and Overview | [name] | F11, F12, all popup screens | new (`PLAN.md` spreads popup work across its stages) |

If a fifth person is available, split package 4 into the popup screens and the Overview logic.

### Package 1: Foundation and tracking

**Owns:** project config, manifest, `scripts/`, `src/shared/`, `src/background/index.ts`, `tabState.ts`, `trackers.ts`, `src/data/`

- [ ] Scaffold the extension (stage 0). **Do this first, because everyone else needs it.**
- [ ] Add the shared types and messages from section 4.3
- [ ] Build `trackers.json` from Tracker Radar (stage 1)
- [ ] Record requests and cookies per tab (stage 2)
- [ ] Call `recordVisit` and `recordCompany` from `tabState.ts`, and route the two Overview messages to package 4's functions in `index.ts`
- [ ] Apply the incognito and storage access settings from section 4.4
- [ ] Pick the demo sites and pre-cache their summaries (stage 8)

**Done when:** a real news site produces a list of tracking companies, and `doubleclick.net` resolves to Google, advertising.

### Package 2: Policy and AI

**Owns:** `src/background/llm.ts`, `src/options/`, `src/popup/policy/` (fetching and text extraction), `src/content/findPolicyLink.ts`

- [ ] Options page and the AI client with fallback (stage 5)
- [ ] Find, fetch and extract the policy text (stage 6)
- [ ] Validate the AI response, check quotes, cache results (stage 6)
- [ ] Add opt-out steps, including the link check (F13, new)
- [ ] Unit tests for quote checking, link checking and provider fallback

**Done when:** a real policy returns verified quotes, and a bad OpenAI key falls back to OpenRouter.

### Package 3: Permissions, grading and submission

**Owns:** `src/content/main-world.ts`, `src/content/isolated.ts`, `src/background/scoring.ts`, `mismatch.ts`, submission material

- [ ] Behavior-only grade and toolbar badge (stage 3)
- [ ] Permission detection with the before-interaction flag (stage 4)
- [ ] Mismatch rules and policy deductions (stage 7)
- [ ] Unit tests, including the worked example in `SCORING.md`
- [ ] Screenshots, demo video and submission checklist (stage 9, everyone helps)

**Done when:** the worked example scores 53 (grade F) in a test, and a test page that asks for location on load is flagged.

### Package 4: Popup and Overview

**Owns:** `src/popup/` except `src/popup/policy/`, `src/background/siteLedger.ts`, `src/background/cookieScan.ts`

- [ ] Build the popup from `design/demo.html`: Report, Behavior and Policy tabs, using sample data until the real data is ready
- [ ] Arrange the Policy tab as the nutrition label: collected, who receives it, how to opt out
- [ ] Site list storage with queued writes (F11)
- [ ] Existing-cookie scan (F12)
- [ ] Overview screen, empty state and clear button
- [ ] Unit tests: the same site is counted once, sites without trackers are counted, companies are sorted by site count, two writes at once both survive, damaged data resets safely

**Done when:** visiting three test pages, two with trackers, shows "2 of 3 sites". The number survives a browser restart, and Clear resets it.

## 6. Build order

| Checkpoint | What works | Needs |
|---|---|---|
| 1 | The extension loads and the shared types are merged | Package 1 |
| 2 | The popup lists real trackers, and the badge shows a grade | Packages 1, 3, 4 |
| 3 | Policy summary, mismatches and opt-out steps work on a real site | Packages 2, 3, 4 |
| 4 | The Overview counts real sites | Packages 1, 4 |
| 5 | Feature freeze: test the production build, record the video, submit | Everyone |

While package 1 finishes the scaffold, packages 2 to 4 can start on logic and tests using the types in section 4.3.

**If time runs short,** cut in this order, then follow the list in `PLAN.md`:
1. Expanding a company to see its sites
2. F12, existing trackers
3. F11 and the Overview screen
4. F13, opt-out steps

The policy-versus-behavior check is what makes the project different, so protect it first.

**For the demo:** use a clean Chrome profile and browse 15 to 20 real sites before recording, so the Overview shows genuine numbers.

## 7. Existing docs to update if this is approved

These are left unchanged in this proposal, for their author to update or approve.

| File | Change |
|---|---|
| `PRD.md` | Add F11 to F13. Remove "local visit history" from Cut. Mention the on-device site list in section 7. |
| `ARCHITECTURE.md` | Add the new files, the `siteLedger` storage row and the `optOut` field |
| `SCORING.md` | State the rule agreed in D3 |
| `AGENTS.md` | Remove "visit history" from out of scope |
| `README.md`, `DEMO_SCRIPT.md`, `SUBMISSION.md` | Describe the Overview and opt-out steps once they work |
| `AI_DISCLOSURE.md` | List Claude Code, which helped draft this document |

## 8. Sources

- [Chrome cookies API](https://developer.chrome.com/docs/extensions/reference/api/cookies)
- [Chrome storage API](https://developer.chrome.com/docs/extensions/reference/api/storage)
- [Chrome match patterns](https://developer.chrome.com/docs/extensions/develop/concepts/match-patterns)
- [Chrome permission warnings](https://developer.chrome.com/docs/extensions/reference/permissions-list)
- [Incognito manifest key](https://developer.chrome.com/docs/extensions/reference/manifest/incognito)
- [Google Data Portability scopes](https://developers.google.com/data-portability/user-guide/scopes) and [policy](https://developers.google.com/data-portability/policy)
- [Google linked apps help](https://support.google.com/accounts/answer/13533235?hl=en)
