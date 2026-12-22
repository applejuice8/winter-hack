# Architecture

## Stack

| Layer | Choice | Why |
|---|---|---|
| Language | TypeScript | Typed messages between extension contexts |
| Build | Vite + `@crxjs/vite-plugin` | Manifest-driven MV3 build with hot reload |
| UI | React (popup and options page) | Fast to build, familiar |
| Validation | `zod` | Validates LLM JSON and stored settings |
| Domain parsing | `tldts` | Correct eTLD+1 for first-party versus third-party checks |
| Tracker data | DuckDuckGo Tracker Blocklist, built from Tracker Radar (trimmed) | Maps domain and URL to company and category |

Fallback if CRXJS gives trouble on the current Vite version: plain Vite with multiple entry points and a hand-written `manifest.json`.

## Components

```mermaid
flowchart LR
  subgraph Page["Web page"]
    MW["main-world.ts<br/>wraps geolocation, getUserMedia,<br/>Notification.requestPermission"]
  end

  subgraph Ext["Extension"]
    CS["content/isolated.ts<br/>relay + policy link finder"]
    SW["background service worker<br/>request log, tab state, scoring,<br/>mismatch rules, LLM client"]
    POP["popup (React)<br/>report UI, fetches policy HTML"]
    OPT["options page<br/>API keys, models"]
    ST[("chrome.storage<br/>session: tab state<br/>local: settings, cache")]
  end

  subgraph Ext2["External"]
    OAI["OpenAI API"]
    OR["OpenRouter API"]
    POLICY["Site privacy policy"]
  end

  MW -- postMessage --> CS
  CS -- runtime message --> SW
  SW <--> ST
  POP <-- runtime message --> SW
  OPT --> ST
  POP -- fetch policy HTML --> POLICY
  SW -- policy text only --> OAI
  SW -. fallback .-> OR
  WR["chrome.webRequest<br/>(observe only)"] --> SW
```

## Data flow

1. **Observe.** `chrome.webRequest.onBeforeRequest` (non-blocking) logs every request per tab. The worker compares each request's eTLD+1 with the tab's top-level eTLD+1 and, for third-party requests, looks the domain up in `trackers.json`.
2. **Detect permission use.** `main-world.ts` runs in the page's JS world (`world: "MAIN"`, `document_start`). It wraps `navigator.geolocation.getCurrentPosition/watchPosition`, `navigator.mediaDevices.getUserMedia`, and `Notification.requestPermission`. On each call it records the API name and `navigator.userActivation.isActive`, then posts a message to `isolated.ts`, which forwards it to the worker. The original function is always called, so the page behaves normally.
3. **Find the policy.** `isolated.ts` scans anchors for "privacy" in the text or href and reports the best candidate to the worker.
4. **Read the policy.** The popup (which has `DOMParser` and host permissions) fetches the policy URL, strips scripts, styles, nav and footer, and extracts text. The text is truncated to about 60,000 characters. A service worker has no `DOMParser`, which is why this step runs in the popup.
5. **Analyze.** The popup sends the text to the worker. The worker checks the cache by domain, then calls OpenAI. On 429, 5xx, a network error, or a missing key it retries once against OpenRouter.
6. **Validate.** The response is parsed with `zod`. Each quote is normalized (whitespace, case) and checked as a substring of the policy text. Claims with unverifiable quotes are dropped and counted ("2 claims could not be verified").
7. **Judge.** `mismatch.ts` and `scoring.ts` take the validated policy JSON plus the tab's observed behavior and produce findings and the grade. No LLM is involved in this step.
8. **Render.** The popup shows grade, deductions, summary, behavior and mismatches.

## Overview: counting websites

The Overview shows two numbers that are never added together.

- **Websites with tracking cookies (works on day one).** `cookieScan.ts` reads every cookie's name and domain. A tracker cookie stored under a website's own name (such as `_ga` or `_fbp`), or a partitioned tracker cookie, says which website it belongs to. Cookies on a tracker's own domain do not, so those companies are listed separately.
- **Sites visited since install.** `siteLedger.ts` records which tracking companies each site contacted.

## Pages that need care

`tabState.ts` handles late requests from the previous page, downloads, prerendered pages, and pages served by a site's own service worker. If a page was already loading when the extension was installed, the popup asks for a reload, because a partial result would look too good. If Chrome shows its own warning or error page, the popup says the page did not load.

## State and storage

| Data | Where | Lifetime |
|---|---|---|
| Per-tab request log, permission events, policy candidate | `chrome.storage.session` (service workers are killed when idle, so in-memory state is not safe) | Cleared on tab close or navigation |
| `siteLedger`: site names, tracking companies and dates | `chrome.storage.local` | Until the user clears the list |
| API keys, model names | `chrome.storage.local` | Until the user removes them |
| Policy analysis cache | `chrome.storage.local`, keyed by domain, with a content hash | 7 days. Bundled demo entries do not expire. |

## LLM contract

Request uses a JSON-schema response format where the provider supports it, with `zod` validation as the real guard. One retry on invalid JSON.

```ts
type Tri = "yes" | "no" | "unclear";
type Claim = { value: Tri; quote: string | null };

type PolicyAnalysis = {
  summary: string[];                     // at most 5 plain-language lines
  sharesWithThirdParties: Claim;
  sellsData: Claim;
  usesAdvertisingTracking: Claim;
  collectsLocation: Claim;
  dataCollected: { type: string; quote: string }[];
  retention: { summary: string; quote: string | null };
  userRights: { right: string; quote: string }[];
};
```

Prompt rules: answer only from the supplied text, use "unclear" when the policy is silent, quote verbatim, never guess.

## Provider fallback

```
OpenAI (gpt-4o-mini)
  ├─ ok → return
  └─ 429 / 5xx / network error / no key
        └─ OpenRouter (openai/gpt-4o-mini) → return or surface error
```

A 401 from OpenAI is shown to the user as "OpenAI key rejected" and also triggers the fallback if an OpenRouter key exists. Models are editable in the options page.

## Manifest permissions

| Permission | Reason |
|---|---|
| `webRequest` | Observe requests (no blocking) |
| `storage` | Settings, cache, tab state |
| `cookies` | Read cookie lifetimes for contacted domains, and count websites with tracking cookies |
| `host_permissions: <all_urls>` | Observe requests on any site, read the active tab's URL, and fetch policy pages cross-origin |

This is a broad permission set. The README explains why each is needed and that nothing leaves the device except policy text.

## Repository layout

```
src/
  background/   index.ts  tabState.ts  trackers.ts  scoring.ts  report.ts
                siteLedger.ts  cookieScan.ts
                llm.ts  mismatch.ts  (planned)
  content/      isolated.ts  main-world.ts  (planned)
  popup/        App.tsx  SiteView.tsx  OverviewView.tsx  ui.tsx  popup.css
  options/      App.tsx  (planned)
  shared/       types.ts  messages.ts
  data/         trackers.json  cookieNames.ts  demo-cache.json (planned)
scripts/        build-tracker-db.mjs
docs/           PRD.md  ARCHITECTURE.md  SCORING.md  PLAN.md
                AI_DISCLOSURE.md  DEMO_SCRIPT.md  SUBMISSION.md
```

## Third-party data

The DuckDuckGo list is published under CC BY-NC-SA 4.0 (checked 22 Dec 2026). It is fine for this hackathon with attribution. A commercial version would need a different source such as EasyPrivacy.
