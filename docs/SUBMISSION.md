# Submission Pack

Draft answers for each item in the hackathon's description requirements, plus the final checklist. Replace bracketed items and update the status section to match what actually ships.

## 1. Title and domain

**PermissionLens: a browser extension that checks whether a website's behavior matches its privacy policy.**

- Primary domain: Cybersecurity & Digital Privacy
- Also: Artificial Intelligence & Machine Learning, Social Impact & Public Innovation

## 2. Problem or opportunity

Privacy policies are long and written in legal language, so people accept them unread. At the same time, sites load trackers, set long-lived cookies and request permissions in ways users cannot see. Existing tools address one half: tracker blockers show behavior without the promises, and policy summarizers show promises without the behavior.

## 3. Motivation

People are asked to consent to data practices they cannot realistically evaluate. A tool that does the reading and the checking for them, and shows evidence, moves that decision from blind trust to informed choice.

## 4. Target users

Everyday internet users, parents and older adults signing up for services, students, and journalists or researchers who want evidence of mismatched claims.

## 5. Proposed solution and objectives

A Chrome extension that gives each site an A to F privacy grade with every deduction explained, summarizes the policy in plain language with quotes, shows observed behavior, and flags where the two disagree.

Objectives: make privacy understandable in under 30 seconds; show evidence rather than opinion; keep user data on the device.

## 6. Major features

- Third-party tracker detection grouped by company and category
- Cookie and permission-request observation, including requests made before any user interaction
- AI policy summary where every claim is backed by a verified quote
- Policy-versus-behavior mismatch flags
- Transparent, rule-based grade
- Provider fallback (OpenAI, then OpenRouter) and per-domain caching
- Opt-out steps taken from the policy, with quotes
- An on-device overview of which tracking companies see you across the sites you visit
- Bring-your-own-key options page

## 7. Technologies and methods

TypeScript, React, Vite, Chrome Manifest V3 (webRequest, content scripts, service worker, storage), `zod`, `tldts`, DuckDuckGo Tracker Radar data, OpenAI API, OpenRouter API. See `ARCHITECTURE.md`.

## 8. How it differs from existing approaches

| Existing tool type | Limitation | PermissionLens |
|---|---|---|
| Tracker blockers (Privacy Badger, Ghostery, uBlock) | Show or block trackers, no link to what the site promised | Compares behavior with the policy |
| Policy summarizers (ToS;DR) | Volunteer-curated, limited sites, no behavior check | Summarizes any policy on demand and checks behavior |
| Generic AI chat summaries | No verification, can invent claims | Quotes are verified against the source text, and the LLM does not grade |

## 9. Real-world relevance

Consumer privacy literacy, journalism and research on tracking practices, and a basis for a future tool for regulators or consumer groups to audit claims at scale.

## 10. Current status and future improvements

**Status:** a working Chrome extension with features F1 to F13. 45 unit tests and 10 end-to-end checks in real Chrome pass. Live AI calls have been tested with simulated replies only. **[update after testing with a real key]**

**Future:** fingerprinting and security-header checks, Firefox support, a shareable report format, multi-language policies, a larger audited tracker dataset, an on-device model option so no text leaves the machine.

## Supporting materials

| Item | Link or location |
|---|---|
| Repository | https://github.com/applejuice8/winter-hack |
| README | `README.md` |
| Architecture | `docs/ARCHITECTURE.md` |
| Scoring rules | `docs/SCORING.md` |
| AI and resource disclosure | `docs/AI_DISCLOSURE.md` |
| Demo video | [add link] |
| Screenshots | `docs/screenshots/` |
| Installation | README, "Install" section |

## Final checklist

- [ ] Title and description complete
- [ ] Category selected (Cybersecurity & Digital Privacy)
- [ ] Problem and solution explained
- [x] Repository public and accessible without login
- [ ] Demo video uploaded, link works, no API keys visible
- [x] Screenshots of grade, mismatch flag and permission flag added
- [ ] `AI_DISCLOSURE.md` reviewed and **[confirm]** markers resolved
- [x] README status table matches what works
- [x] Tracker Radar attribution and license check done
- [x] No secrets in the repository or git history (`git log -p | grep -i "sk-"`)
- [x] Extension loads from a fresh clone following the README steps
