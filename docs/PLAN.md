# One-Day Build Plan

Target: a working Chrome extension, a README, and a demo video by the end of the day. Order is chosen so each stage leaves something demonstrable, and cuts happen from the bottom.

## Stages

| # | Stage | Est. | Done when |
|---|---|---|---|
| 0 | Scaffold: Vite, CRXJS, React, TypeScript, manifest, popup says "hello" in a loaded unpacked extension | 45 min | Extension loads in `chrome://extensions` |
| 1 | Tracker DB: `scripts/build-tracker-db.mjs` downloads Tracker Radar, writes trimmed `trackers.json` (domain, owner, categories) | 45 min | Lookup of `doubleclick.net` returns Google and an advertising category |
| 2 | Request observation: `webRequest` listener, per-tab state in `storage.session`, third-party detection with `tldts`, popup lists trackers grouped by company | 1 h 15 min | Popup on a news site lists real trackers |
| 3 | Scoring (behavior only) and the toolbar badge | 45 min | Badge shows a grade, popup shows deductions |
| 4 | Permission detection: `main-world.ts`, `isolated.ts` relay, user-gesture flag | 1 h | A test page calling `getCurrentPosition` on load appears as "before interaction" |
| 5 | Options page, settings storage, LLM client with OpenAI to OpenRouter fallback | 1 h | A test call succeeds with each provider, and falls back when OpenAI is given a bad key |
| 6 | Policy discovery, fetch and text extraction in the popup, analysis with `zod` validation and quote verification, cache | 1 h 30 min | Summary with verified quotes appears for a real site |
| 7 | Mismatch rules and policy deductions; unit tests for `scoring.ts` and `mismatch.ts` | 1 h | Worked example in `SCORING.md` reproduces in a test |
| 8 | Demo hardening: pick 3 to 4 demo sites, pre-cache their summaries in `demo-cache.json`, fix layout and loading and error states | 1 h | Full demo runs offline for cached sites |
| 9 | Docs, screenshots, video recording | 1 h 30 min | `SUBMISSION.md` checklist is complete |

Total: about 11 hours. If the day runs short:

1. Drop stage 8 polish, keep the pre-cache.
2. Drop M3 (location mismatch).
3. Drop the cookie lifetime deduction (B5).

Stages 0 to 3 alone are a valid behavior-only product. Stages 0 to 7 are the full MVP.

## Risks and responses

| Risk | Response |
|---|---|
| CRXJS and the current Vite version conflict | Switch to plain Vite multi-entry build. Budget 30 min, decide by end of stage 0. |
| Policy page is rendered by JavaScript, so fetched HTML is empty | Fall back to "policy could not be read" and show the link. Choose demo sites whose policies fetch cleanly. |
| LLM output is invalid JSON or quotes do not verify | `zod` validation, one retry, drop unverifiable claims. |
| Live API fails during the video | Pre-cached demo summaries. |
| Service worker killed mid-session, losing state | All per-tab state lives in `storage.session`. |
| Main-world script misses calls made before it loads | Register at `document_start` and `all_frames`. Note as a limitation if it persists. |
| Mismatch rule fires falsely | Rules need a verified quote and a concrete observation, and silence never counts as a claim. |

## Testing approach

- **Unit tests (Vitest):** `scoring.ts`, `mismatch.ts`, quote verification, third-party detection, fallback logic with a mocked `fetch`.
- **Manual:** a small local test page that calls geolocation on load, calls it on click, and loads a few known tracker domains. Then the 3 to 4 real demo sites.
- **Check before recording:** load the production build (`vite build`) as unpacked, not the dev build.

## Definition of done

- Extension loads from `dist/` and works on the demo sites.
- The mismatch flag fires on at least one real site, with evidence a viewer can verify.
- Fallback to OpenRouter is demonstrated at least once, or shown in a unit test.
- README, docs and the AI disclosure match what the code actually does.
- Nothing is pushed until the owner has reviewed.
