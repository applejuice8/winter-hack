# AI Use and External Resources Disclosure

The hackathon rules ask for transparency about AI tools, third-party APIs and pre-existing components. This file records them. Items marked **[confirm]** need the author to check them before submission.

## AI tools used to build the project

| Tool | Used for |
|---|---|
| Kiro (AI coding assistant) | Planning and the documents in `docs/`. Code scaffolding and implementation as the project progresses. **[confirm: update this row to match what was actually generated versus written by hand]** |
| Claude Code (AI coding assistant) | Helped draft `docs/DESIGN_AND_TASKS.md`. Generated most of the extension code, the tests, the sample site and the bundled policy readings from the team's documents and mockup. Later redesigned the popup, overview and settings page, and tested that design with five AI reviewer agents. No people took part in that review. **[confirm]** |

The author chose the product concept, scope, stack and provider setup, and is responsible for reviewing and testing the result. **[confirm]**

## AI services used at runtime

| Service | Purpose | Data sent |
|---|---|---|
| OpenAI API (default model `gpt-6-luna`) | Extracts structured claims from a privacy policy | Text of one privacy policy page and the links on it, only when the user opens the popup on that site |
| OpenRouter API (fallback, default model `openai/gpt-6-luna`) | Same, used if OpenAI is rate limited, down or unconfigured | Same |
| OpenAI, then OpenRouter (same models and fallback) | Answers questions in the popup's Ask tab | Your question, up to 6 earlier turns, and up to 9 short passages chosen on your device: the grade summary, deductions, tracking company names and counts, the policy's readings and quotes, and pieces of the policy text. Sent only when you ask. Never the page address. |
| OpenAI and OpenRouter model lists | Fills the Ask tab's model picker and checks that a model exists. No tokens are used. | Only your API key, as a request header, when the Ask tab opens. No page data. |

Not sent to any service: browsing history, page addresses, page content other than the policy, cookie values, or any user identifier. Users can supply their own API keys, which are stored in `chrome.storage.local` on their device. If the shared key is set up (`docs/SHARED_KEY.md`), requests from users without a key pass through the team's server on Vercel, which does not log or store them. Vercel sees the caller's IP address.

The LLM extracts and quotes claims. It does **not** assign the grade. Grading and mismatch detection are deterministic code in `src/background/scoring.ts` and `src/background/mismatch.ts`.

Policy readings for Wikipedia, DuckDuckGo, The Star (Malaysia) and the sample site ship in `src/data/demo-cache.json`. Claude Code prepared them in advance, not the runtime service, and the popup labels them. Their quotes are checked against the live policy each time.

## Third-party data and libraries

| Resource | Use | License |
|---|---|---|
| DuckDuckGo Tracker Radar and extension blocklist | Maps tracker domains to companies and categories | CC BY-NC-SA 4.0, checked in the repository's `LICENSE` on 22 December 2026. Used for a non-commercial hackathon with attribution. The derived `trackers.json` keeps this license. |
| Open Cookie Database | Used to check the tracker cookie names in `src/data/cookieNames.ts`. No data copied. | Apache 2.0 |
| OpenAI pricing page | Prices in `src/data/openaiPrices.ts`, copied by hand on 22 December 2026. They can go stale. OpenRouter prices are read live from its API. | Public facts, no code copied |
| React | Popup and options UI | MIT |
| Vite, `@vitejs/plugin-react` | Build tooling | MIT |
| `zod` | Schema validation | MIT |
| `tldts` | Domain parsing | MIT |
| Vitest, `happy-dom` | Tests | MIT |
| `puppeteer-core` | End-to-end test | Apache 2.0 |
| TypeScript | Language | Apache 2.0 |
| Magic UI, Tremor, Animate UI | Ideas for the redesign: the number that counts up, the progress ring, shimmering text, ranked bars and motion timing. Written from scratch in CSS and React. No code copied and no package added. | Not applicable |
| Archivo (font, self-hosted in `design/fonts/`) | Typeface for the design mockup and the extension | SIL Open Font License 1.1 (Google Fonts) |

## What was independently developed

- The product concept: comparing a policy's claims with observed browser behavior.
- The mismatch rules and scoring model (`docs/SCORING.md`).
- The Ask tab retrieval (`src/shared/rag.ts`): keyword scoring on the device, and citation checking that removes ids of passages that were not sent.
- The quote-verification step that discards unverifiable LLM claims.
- The request observation, permission-detection and UI code. **[confirm per the AI tools table above]**

## Known limits of the AI component

- Summaries can be wrong or incomplete. Every claim shows a quote so the user can verify it.
- A claim whose quote is not found in the policy text is discarded and counted.
- Answers in the Ask tab can be wrong. They show the passages they cite, and the model is told to use only those. It cannot change the grade.
- The grade is a heuristic, not legal advice.
