# AI Use and External Resources Disclosure

The hackathon rules ask for transparency about AI tools, third-party APIs and pre-existing components. This file records them. Items marked **[confirm]** need the author to check them before submission.

## AI tools used to build the project

| Tool | Used for |
|---|---|
| Kiro (AI coding assistant) | Planning and the documents in `docs/`. Code scaffolding and implementation as the project progresses. **[confirm: update this row to match what was actually generated versus written by hand]** |
| Claude Code (AI coding assistant) | Reviewed the plan, helped draft `docs/DESIGN_AND_TASKS.md`, and wrote the first working version: the code and unit tests in `src/`, `scripts/` and the build config, plus matching edits to these docs. The popup design comes from `design/demo.html`. **[confirm]** |

The author chose the product concept, scope, stack and provider setup, and is responsible for reviewing and testing the result. **[confirm]**

## AI services used at runtime

| Service | Purpose | Data sent |
|---|---|---|
| OpenAI API (default model `gpt-4o-mini`) | Extracts structured claims from a privacy policy | Text of one privacy policy page, only when the user opens the popup on that site |
| OpenRouter API (fallback, default model `openai/gpt-4o-mini`) | Same, used if OpenAI is rate limited, down or unconfigured | Same |

Not sent to any service: browsing history, page content other than the policy, cookies, or any user identifier. The user supplies their own API keys, which are stored in `chrome.storage.local` on their device.

The LLM extracts and quotes claims. It does **not** assign the grade. Grading and mismatch detection are deterministic code in `src/background/scoring.ts` and `src/background/mismatch.ts`.

## Third-party data and libraries

| Resource | Use | License |
|---|---|---|
| DuckDuckGo Tracker Blocklists (built from Tracker Radar) | Maps tracker domains to companies and categories | CC BY-NC-SA 4.0, checked on the repository on 22 Dec 2026. Used here for a non-commercial hackathon with attribution in `src/data/README.md`. |
| Open Cookie Database | Used to check tracker cookie names. No data copied. | Apache 2.0 |
| React | Popup and options UI | MIT |
| Vite, `@crxjs/vite-plugin` | Build tooling | MIT |
| `zod` | Schema validation | MIT |
| `tldts` | Domain parsing | MIT |
| Vitest | Tests | MIT |
| Archivo (font, self-hosted in `design/fonts/`) | Typeface for the design mockup and the planned UI | SIL Open Font License 1.1 (Google Fonts) |

Library licenses should be re-checked against `package.json` once dependencies are installed.

## What was independently developed

- The product concept: comparing a policy's claims with observed browser behavior.
- The mismatch rules and scoring model (`docs/SCORING.md`).
- The quote-verification step that discards unverifiable LLM claims.
- The request observation, permission-detection and UI code. **[confirm per the AI tools table above]**

## Known limits of the AI component

- Summaries can be wrong or incomplete. Every claim shows a quote so the user can verify it.
- A claim whose quote is not found in the policy text is discarded and counted.
- The grade is a heuristic, not legal advice.
