# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack
Chrome Manifest V3 extension. TypeScript, React, plain Vite. Chrome only. Confirmed with the owner during planning (see `docs/ARCHITECTURE.md`).

## Users
Everyday internet users deciding whether to give a website their data, in the few seconds after a page loads. Secondary: parents, older adults and students signing up for services; journalists and researchers who want evidence of privacy claims that do not hold up. They are not security experts and will not read a policy.

## Product Purpose
PermissionLens gives a plain-language privacy report for the site you are on and checks whether the site's behavior matches its privacy policy. Success: a user understands in under 30 seconds why a site got its grade and can verify each claim themselves.

## Positioning
Tracker blockers show behavior without the promises. Policy summarizers show promises without the behavior. PermissionLens compares the two and shows the evidence for each side. The grade comes from fixed, visible rules. The AI only extracts claims, and every claim carries a quote that is verified against the policy text.

## Operating Context
A toolbar popup in Chrome (about 380 to 420 px wide) opened on the page being judged, plus a small options page for API keys. Used in short glances. The demo is recorded as a 1080p screen capture for a hackathon submission (Dev Winter of Creativity, Devpost).

## Capabilities and Constraints
- Grade A to F from deterministic rules, with every deduction listed and linked to evidence (`docs/SCORING.md`).
- Observed behavior: third-party trackers grouped by company and category, cookies, permission requests (location, camera, microphone, notifications) and whether they happened before any user interaction.
- Policy summary with verified quotes. A claim whose quote is not found in the policy text is dropped and counted.
- Mismatch flags where the policy and the behavior disagree. Silence in a policy is not a claim and never creates a mismatch.
- Privacy: behavior analysis is local, only policy text and links, plus Ask tab questions with recent chat and parts of the report, go to OpenAI (OpenRouter fallback) using the user's own key, no telemetry.
- Known limits to state honestly: AI can be wrong, JavaScript-only policies may not be read, server-side tracking is invisible, the grade is a heuristic and not legal advice.

## Evidence on Hand
No real customers, benchmarks or user testing. Demo content in mockups is synthetic and must be labeled as such. Real demo sites are chosen after the extension works.

## Product Principles
1. Evidence over opinion: every grade point and every flag shows what it came from.
2. The AI reads, the rules judge.
3. Say what is known and what is not. "Unclear" is a valid answer.
4. Private by default; the tool must not be a new source of leakage.
5. Calm and quick to read. The user is mid-task on another site.

## Accessibility & Inclusion
Plain language, no jargon without explanation. Meaning must not rely on color alone (the grade also appears as a letter and a word). Keyboard operable, readable contrast.

## Provenance of this record
Written from the planning conversation with the owner (product questions on scope, users, stack, privacy and provider setup were answered there) and from `docs/PRD.md`. It was not collected in a separate interview.
