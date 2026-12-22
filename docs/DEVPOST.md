# Devpost form answers

Copy each section into the matching Devpost field. Items in **[brackets]** need you.

## 1. Project name (max 60)

PermissionLens: does a site do what its policy says?

## 2. Elevator pitch (max 200)

A Chrome extension that grades any site A to F by checking its privacy policy against what the page actually does. Every flag shows a verified quote and the evidence, and the AI never sets the grade.

## 3. About the project

## Inspiration

Almost nobody reads privacy policies, and a policy is only a promise. While you read (or don't), the page may already be loading dozens of third-party trackers, setting year-long cookies or asking for your location before you have clicked anything. Tracker blockers show what runs but not what the site promised. Policy summarizers show what is promised but not what the site does. We wanted a tool that puts the two side by side and shows the evidence for both.

## What it does

Open a site and PermissionLens gives it an A to F grade, then shows three things:

- **What the site says.** A short plain-language summary of its privacy policy, as a "privacy facts" label. Every statement has a quote from the policy behind it.
- **What the site does.** Third-party tracking companies grouped by company, cookie lifetimes, and permission requests (location, camera, microphone, notifications), including ones made before you touched the page.
- **Where they disagree.** For example, the policy says "we do not share your personal information with third parties" and three tracking companies loaded on the page.

Every point taken off the grade is listed with its evidence. An **Ask** tab answers questions about the report and cites the passages it used. An **Overview** counts, on your device only, how many of the sites you visit contacted tracking companies and which companies see you most.

## How we built it

It is a Manifest V3 extension in TypeScript and React, built with plain Vite.

- **Observing.** A non-blocking `webRequest` listener logs requests per tab and maps each third-party domain to a company and category using a trimmed copy of DuckDuckGo Tracker Radar. A script in the page's own JavaScript world wraps the geolocation, `getUserMedia` and `Notification.requestPermission` APIs and records whether each call happened before any click or key press. The original function is always called, so pages behave normally.
- **Reading the policy.** The popup fetches the policy and extracts the text, because service workers have no `DOMParser`. An LLM (OpenAI first, OpenRouter as fallback) returns structured JSON that `zod` validates.
- **The AI does not grade.** It only extracts claims with quotes. Each quote must appear in the fetched policy text, or the claim is dropped and counted. A "no" claim must also contain a word that denies something. Silence in a policy is never a claim and never creates a mismatch.
- **The grade is plain arithmetic.** It starts at 100 and subtracts fixed deductions:

  $$\text{score} = 100 - \sum_i d_i, \qquad d_{\text{ads}} = \min(30,\ 4\,n_{\text{ads}}), \qquad d_{\text{analytics}} = \min(15,\ 2\,n_{\text{analytics}})$$

  Policy-versus-behavior mismatches take off at most 30 more. Our worked example: 6 advertising companies, 4 analytics companies and a "we do not share" policy give $100 - 24 - 8 - 15 = 53$, which is an F.
- **Ask tab.** A small retrieval step runs on the device. It builds passages from the report and the policy text, ranks them with BM25, and sends only the best nine, never the page address. Citations to passages that were not sent are removed from the answer.
- **Shared key.** A small Vercel function holds one spending-limited key so people can try the extension without their own. It does two fixed jobs, limits request size and rate, and logs nothing. A key saved in settings takes priority.
- **Tests.** 68 Vitest unit tests cover scoring, quote verification, provider fallback, retrieval and the server. A puppeteer script loads the built extension into real Chrome and checks it against an invented local news site.

## Challenges we ran into

- **Chrome stops the service worker when idle,** so per-tab state lives in `chrome.storage.session`, and every handler waits for it to load first.
- **`webRequest` does not report files Chrome already holds in memory,** so a reload would hide trackers and improve the grade. The page's resource list fills the gap.
- **Pages that never loaded.** Chrome's HTTP warning and error pages look like a page with no trackers. We detect them and show no grade instead of a misleading A. Downloads and cancelled clicks keep the current report.
- **"Google" on YouTube is not an outside company,** so a company that runs the site is left out of the grade, the cookies and the Overview.
- **Not letting the AI invent a mismatch.** A hallucinated "we never share your data" would create a false accusation. Quote checking, the denial-word rule and "unclear never fires" exist for that reason.
- **Finding a real mismatch.** In a short survey we did not find a well-known site with a clear contradiction, so our mismatch demo uses an invented test site, and we say so. The Star (Malaysia), for example, discloses its advertising tracking, so it gets a low grade with no contradiction.
- **Licensing and privacy.** Tracker Radar is CC BY-NC-SA 4.0, so the project is non-commercial and credits it. The shared server had to keep the key out of the extension, since anyone can read an extension's files.

## Accomplishments that we're proud of

- The core idea works end to end: a verified policy quote next to the requests that contradict it.
- Every deduction and flag points to its evidence, and the grade can be reproduced by hand.
- Behavior analysis runs entirely in the browser. No browsing history, page addresses or cookie values are sent anywhere, and there is no telemetry.

## What we learned

- Let the model read and let code judge. Keeping the AI out of the score made the product testable and explainable.
- Verification beats prompting. Checking quotes against the source text caught what careful prompts alone did not.
- Manifest V3 changes how you structure state, and browser APIs have real blind spots (cached resources, error pages) that a grade must not hide.

## What's next

Fingerprinting and security-header checks, a shareable report, policies in other languages, a larger audited tracker dataset, an on-device model so no text leaves the machine, and Firefox support.

## Honest limits

AI summaries can be wrong, so the quotes are shown for checking. Policies that load only through JavaScript or sit behind a login may not be readable. Server-side tracking cannot be seen from a browser. The grade is a heuristic, not legal advice. Live AI calls are tested with simulated replies; the bundled policy readings for the sample site, Wikipedia, DuckDuckGo and The Star were prepared with an AI assistant in advance and are labeled as such in the popup. Full disclosure is in `docs/AI_DISCLOSURE.md`.

## 4. Built with (21 tags, each under 64 characters)

typescript, react, vite, chrome-extension, manifest-v3, chrome-webrequest-api, zod, tldts, vitest, happy-dom, puppeteer, openai-api, openrouter, duckduckgo-tracker-radar, vercel, doppler, node.js, pnpm, bm25, rag, css

## 5. "Try it out" links

- Source code and install steps: https://github.com/applejuice8/winter-hack
- Demo video: **[add link after upload]**

How to try it (put in the description or a README link): `pnpm install && pnpm build`, load `dist/` at `chrome://extensions` with Developer mode on, then run `pnpm sample` and open http://localhost:4173 for the invented mismatch site. Wikipedia, DuckDuckGo and The Star also work without a key.

## 6. Demo images

Folder: `docs/screenshots/devpost/`. Upload in this order. The two `gallery-*` images are 3000×2000 (3:2), so they suit Devpost's thumbnail and first slots. The `p*` files are the popup at 2x (800×1200).

| Order | File | Shows |
|---|---|---|
| 1 | `gallery-1-mismatch.png` | Policy quote against behavior, the facts label, and trackers (invented test site) |
| 2 | `gallery-2-grade-overview-ask.png` | Grade A on Wikipedia, the Overview, and the Ask tab |
| 3 | `p1-report-mismatch.png` | The mismatch card on its own |
| 4 | `p2-policy-facts.png` | Policy summary |
| 5 | `p3-behavior.png` | Observed trackers |
| 6 | `p5-report-wikipedia.png` | Grade A |
| 7 | `p4-overview.png` | Overview across sites |
| 8 | `p6-ask.png` | Ask tab |
| 9 | `p7-report-dark.png` | Dark mode (score reads 44 because the test browser had collected extra cookies) |
| 10 | `p8-settings.png` | Settings: optional keys, what is sent |

The mismatch screenshots are of an invented site (`pnpm sample`). Keep that caption on the Devpost page.
