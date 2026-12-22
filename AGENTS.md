# AGENTS.md

Guidance for AI coding agents working on PermissionLens.

> **These are guidelines, not rigid rules.** They capture the current plan and conventions so agents start with the same context. If something here is wrong, outdated or gets in the way, adapt it, explain the change, and update this file. The project owner's instructions in the current conversation take precedence.

## Project

PermissionLens is a Chrome (Manifest V3) extension that compares a website's privacy policy with its observed behavior and shows a plain-language report with an A to F grade. It is a one-day hackathon project (Dev Winter of Creativity). Read these before making design decisions:

- `docs/PRD.md`: what and why
- `docs/ARCHITECTURE.md`: components, data flow, storage, LLM contract
- `docs/SCORING.md`: grade and mismatch rules
- `docs/PLAN.md`: build order and what to cut first
- `docs/AI_DISCLOSURE.md`: must stay accurate (see below)

## Stack

TypeScript, React (popup and options), plain Vite (`scripts/build.mjs`), `zod`, `tldts`, Vitest, and `puppeteer-core` for the end-to-end test.

## Working principles

- **Build in the order in `docs/PLAN.md`.** Each stage should leave something that runs. Prefer a working smaller thing over a half-finished bigger one.
- **Keep it simple.** One day is short. Avoid abstractions, config systems and features that the MVP does not need.
- **Check your work.** Build the extension, load `dist/` as an unpacked extension when you can, and run the unit tests. Say clearly when something could not be verified (for example, no browser available).
- **Do not push.** The owner reviews first. Do not run `git push`, force-push, or rewrite history unless asked. Commit only when asked.
- **Ask before** deleting files you did not create, changing the product scope, or adding permissions to the manifest.

## Design decisions worth preserving

These came out of planning. Change them if you find a better approach, and note why.

- **The LLM never assigns the grade.** It extracts claims with quotes. Scoring and mismatch detection are deterministic code, so they can be tested and explained.
- **Verify quotes.** A policy claim counts only if its quote appears in the fetched policy text. Otherwise treat it as `unclear` and count it as unverified.
- **Silence is not a claim.** A policy value of `unclear` never triggers a mismatch.
- **Show evidence.** Every deduction and flag should point to its evidence (policy quote, request, or API call).
- **Privacy first.** Never send browsing history, URLs of visited pages, cookies or user identifiers anywhere. Only the policy text, the links on that page, and what the Ask tab needs (the question, recent chat, and chosen passages of the report and policy) go to the LLM. No telemetry.
- **Per-tab state lives in `chrome.storage.session`.** MV3 service workers are killed when idle, so in-memory state is not safe.
- **Observe, do not block.** Use non-blocking `webRequest`. Blocking trackers is out of scope.
- **Fetch and parse policy HTML in the popup**, since service workers have no `DOMParser`.
- **LLM providers:** OpenAI first, OpenRouter as fallback (429, 5xx, network error, missing key). Keys come from the options page.

## Code conventions

- TypeScript strict mode. Avoid `any`. Validate anything from the LLM, storage or page messages with `zod`.
- Put shared types and message definitions in `src/shared/`.
- Keep scoring and mismatch logic in pure functions with no browser APIs, so Vitest can test them directly.
- Small modules with clear names. Match the layout in `docs/ARCHITECTURE.md` unless there is a reason not to.
- Comments explain why, not what.

## Commands

```bash
pnpm install
pnpm build:trackers   # download and trim DuckDuckGo Tracker Radar
pnpm dev              # rebuild on change (reload the extension yourself)
pnpm build            # production build into dist/
pnpm test             # Vitest
pnpm test:e2e         # checks dist/ in the installed Chrome
pnpm sample           # invented test site on localhost:4173
```

Load `dist/` through `chrome://extensions` with Developer mode on. Test the production build before recording the demo.

## Secrets

- Never commit API keys, `.env` files or real keys in test fixtures. Use obvious fakes such as `sk-test-fake`.
- Never print keys in logs or UI. Mask them in the options page.
- Before finishing, check that nothing key-like is in the working tree.

## Documentation upkeep

- Keep `README.md`'s feature status table honest. Mark a feature done only after it works.
- If you add a dependency, library, dataset or AI-generated component, update `docs/AI_DISCLOSURE.md`. The hackathon requires this transparency.
- If you change scoring or mismatch rules, update `docs/SCORING.md` and the tests together.
- Resolve or leave `[confirm]` markers for the owner. Do not fill them in on their behalf.

## Out of scope unless asked

Firefox or Safari support, accounts, a backend beyond the shared-key server in `server/`, analytics, tracker blocking, legal-compliance judgments, peer comparison.
