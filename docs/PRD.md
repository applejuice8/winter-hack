# PermissionLens: Product Requirements

## 1. Summary

PermissionLens is a Chrome extension that gives a plain-language privacy report for the site you are on. It compares what the site's privacy policy **says** with what the site **does** in the browser, and flags where the two disagree.

- **Primary domain:** Cybersecurity & Digital Privacy
- **Secondary domains:** AI/ML (policy analysis), Social Impact (digital literacy)

## 2. Problem

- Privacy policies are long, legal, and rarely read.
- Tracking, fingerprinting and permission prompts happen invisibly.
- Tracker blockers show *what runs* but not what the policy promised. Policy summarizers (for example ToS;DR) show *what is promised* but not what the site does, and cover a limited set of sites.
- Nobody checks the two against each other for the user.

## 3. Users

| User | Need |
|---|---|
| Everyday user | A fast answer to "should I give this site my data?" |
| Parent, older adult, student | Plain-language explanation without jargon |
| Journalist, researcher | Evidence of claims that do not match behavior |

## 4. Goals and non-goals

**Goals (MVP, one day)**
1. Show a grade (A to F) for the current site, with every deduction visible.
2. Summarize the privacy policy in about five plain lines, each backed by a quote from the policy.
3. Show observed behavior: third-party trackers by company, cookies, permission requests.
4. Flag policy-versus-behavior mismatches with evidence on both sides.
5. Keep browsing data on the device.

**Non-goals**
- Blocking trackers (Privacy Badger and uBlock already do this).
- Legal compliance judgments (GDPR, CCPA). The grade is a heuristic, not legal advice.
- Firefox or Safari support.
- Accounts, analytics, or a backend beyond the small server that holds the shared AI key.

## 5. Features

### Must have (MVP)
| ID | Feature | Acceptance criteria |
|---|---|---|
| F1 | Request observation | Third-party requests per tab are captured and mapped to a company and category using the bundled tracker database. |
| F2 | Cookie summary | First-party and third-party cookie counts and lifetimes are listed. |
| F3 | Permission-request detection | Calls to geolocation, camera/microphone and notifications are detected. Each records whether it happened before any user interaction. |
| F4 | Policy discovery | The extension finds the privacy policy link in the page. If none is found, it tries `/privacy` and `/privacy-policy`. If it still finds nothing, "No policy found" is a finding. |
| F5 | Policy summary | An LLM returns structured JSON. Every claim includes a quote. Quotes that do not appear in the policy text are dropped. |
| F6 | Mismatch detection | Deterministic rules (see `SCORING.md`) compare the policy JSON with observed behavior. |
| F7 | Grade | A rule-based score with a visible list of deductions. The LLM never sets the grade. |
| F8 | Options page | The user enters OpenAI and OpenRouter keys and picks models. |
| F9 | LLM fallback | OpenAI is tried first. On rate limit, server error, network error or missing key, OpenRouter is used. |
| F10 | Summary cache | Per-domain cache. A few demo sites ship pre-cached. |

### Added after planning
| ID | Feature | Acceptance criteria |
|---|---|---|
| F11 | Site count | Counts visited sites that contacted tracking companies, from install onwards. |
| F12 | Existing trackers | Lists tracking companies that already have cookies in this browser, and the websites those cookies can be tied to. |
| F13 | Opt-out steps | Shows how to opt out according to the policy, with a verified quote. |

### Stretch (only if time remains)
- Fingerprinting detection (canvas, WebGL, audio).
- Mixed-content and security-header checks.
- Export a report as Markdown.

### Cut
- Peer comparison.

## 6. User flow

1. User opens a site. The toolbar badge shows the behavior-only grade right away.
2. User clicks the icon. The popup shows the grade, deductions, and observed behavior.
3. The popup starts the policy analysis. If a cached result exists it appears immediately. Otherwise a loading state appears, then the summary and mismatch flags.
4. Each finding can be expanded to show evidence: the policy quote and the network request or API call.
5. If no API key is set, the popup shows behavior-only results and a link to the options page.

## 7. Privacy requirements

- Browsing history and URLs of visited pages are never sent anywhere.
- The Overview stores site names, company names and dates on the device only. The user can clear it.
- The text of one privacy policy and the links on that page are sent to the LLM only when the user opens the popup on that site.
- The Ask tab sends the question, recent chat, and chosen passages of the report and policy, only when the user asks something.
- API keys are stored in `chrome.storage.local` and never in the repository or the bundle.
- No telemetry.
- The README and `AI_DISCLOSURE.md` say plainly where data goes.

## 8. Success measures for the demo

- Works on at least three real sites without manual fixes.
- At least one site shows a real, verifiable mismatch.
- Popup shows results in under 2 seconds for cached sites and under 15 seconds for a fresh policy.

## 9. Known limitations (to state in the submission)

- LLM summaries can be wrong. Quotes are shown so users can verify.
- Policies that load only via JavaScript or sit behind a login may not be read.
- Server-side tracking is invisible to a browser extension.
- The tracker database is a snapshot and goes stale.
- The grade is a heuristic.
