# Scoring and Mismatch Rules

The grade is computed by deterministic code. The LLM only extracts what the policy says. It never assigns a score.

## Grade

Start at **100**. Subtract deductions. Show every deduction in the popup with its reason and evidence.

| Grade | Score |
|---|---|
| A | 90 to 100 |
| B | 80 to 89 |
| C | 70 to 79 |
| D | 55 to 69 |
| F | below 55 |

If the policy has not been analyzed (no key, no policy found, or still loading), only behavior deductions apply and the badge reads "behavior only".

## Behavior deductions (no policy needed)

| Code | Condition | Points | Cap |
|---|---|---|---|
| B1 | Each distinct **advertising** company contacted as a third party | -4 | -30 |
| B2 | Each distinct **analytics or other tracking** company contacted | -2 | -15 |
| B3 | Permission API called **before** any user interaction | -10 each | -20 |
| B4 | Permission API called after a user gesture | 0 (listed only) | n/a |
| B5 | Third-party cookie with lifetime over 1 year | -3 each | -10 |
| B6 | Page served over HTTP | -30 | n/a |

How the behavior rules count:

- **A company that owns the site is not an outside company.** Google does not count on YouTube. This applies to the grade, the cookies and the Overview.
- Each company counts once. If it has both advertising and analytics domains on the page, it counts as advertising.
- "Before any interaction" means no click or key press yet, on the page or in the frame that asked. Each kind of permission counts once.
- B5 looks only at cookies that can be sent from inside another site's page (`SameSite=None`).
- B6 does not apply to pages on your own computer or local network.
- Files Chrome already holds in memory are counted too, so reloading a page does not improve its grade.

Stretch: fingerprinting call (-10 per technique, cap -20), mixed content (-5).

Advertising versus analytics comes from Tracker Radar categories ("Ad Motivated Tracking" versus "Analytics", "Session Replay" and similar). Content delivery networks and consent tools do not count. `scripts/build-tracker-db.mjs` has the exact mapping, including four manual corrections such as counting Google Tag Manager as analytics.

## Policy deductions

| Code | Condition | Points |
|---|---|---|
| P1 | No privacy policy found (no link, and `/privacy` and `/privacy-policy` both return 404) | -15 |
| P2 | Policy says it sells personal data | -15 |
| P3 | Policy states no retention period (`unclear`) | -3 |
| P4 | Policy lists no deletion right | -5 |

## Mismatch rules (policy versus behavior)

Each rule needs evidence on both sides: a verified policy quote and a concrete observation.

| Code | Policy says | Site does | Severity | Points (cap -30 total) |
|---|---|---|---|---|
| M1 | Does **not** share data with third parties (`sharesWithThirdParties = no`) | Contacts one or more advertising or analytics third parties | High | -15 |
| M2 | Does **not** use advertising tracking (`usesAdvertisingTracking = no`) | Contacts advertising trackers | High | -15 |
| M3 | Does not collect location (`no`) or never mentions it (`unclear`) | Calls the geolocation API | Medium | -8 |
| M4 | (Any) | Requests camera, microphone or notifications before user interaction | Medium | covered by B3, shown as a flag |

When the policy value is `unclear`, M1 and M2 do not fire, because silence is not a claim. The popup shows "policy is unclear about third-party sharing" as a note.

## Quote verification

A policy claim counts only if its `quote` appears in the fetched text after normalizing whitespace and case. A claim whose quote fails verification is treated as `unclear` and counted in "N claims could not be verified". A "no" answer must also have a quote that denies something ("not", "never", "without"). This stops a hallucinated "we do not share your data" from creating a false mismatch.

## Worked example

A news site contacts 6 advertising companies and 4 analytics companies, never prompts for permissions, and its policy states "We do not share your personal information with third parties."

- B1: 6 x -4 = -24
- B2: 4 x -2 = -8
- M1: -15
- Score: 100 - 24 - 8 - 15 = **53**, grade **F**, with the M1 flag showing the policy sentence next to the six ad domains.
