# PermissionLens

A Chrome extension that tells you, in plain language, what a website does with your data, and whether that matches what its privacy policy says.

Built for the **Dev Winter of Creativity** hackathon.

## Themes

- **Primary:** Cybersecurity & Digital Privacy
- **Also:** Artificial Intelligence & Machine Learning, Social Impact & Public Innovation

## The problem

Privacy policies are long, written in legal language, and almost never read. Meanwhile, the site you are on may load dozens of third-party trackers, set long-lived cookies, or ask for your location before you have clicked anything. You can't see any of it.

Existing tools cover only half the picture. Tracker blockers show what is running but not what the site promised. Policy summarizers show what is promised but not what the site actually does.

## The product

Open a website and PermissionLens gives it an A to F privacy grade. Click the icon to see three things:

1. **What the site says.** A short, plain-language summary of its privacy policy, with a quote from the policy behind every claim.
2. **What the site does.** The third-party companies tracking you, the cookies it sets, and any permission requests (location, camera, microphone, notifications), including ones made before you interacted with the page.
3. **Where they disagree.** For example: the policy says it does not share data with third parties, while six advertising companies loaded on the page.

Every point taken off the grade is listed with its evidence, so you can see why.

## Who it's for

- Everyday internet users who want a quick answer to "should I give this site my data?"
- Parents, older adults and students signing up for services.
- Journalists and researchers looking for evidence of privacy claims that don't hold up.

## What makes it different

- **It checks promises against behavior.** Comparing the policy with what the site does is the core idea, and the part existing tools don't do.
- **The AI doesn't decide the grade.** AI only reads the policy and extracts claims. The grade and the mismatch flags come from fixed, visible rules.
- **Claims are verified.** If the AI quotes something that isn't in the policy, that claim is discarded.
- **Private by design.** Behavior analysis happens in your browser. Only the text of one privacy policy is sent to an AI provider, using your own API key. Your browsing history is never sent anywhere.

## Limitations

AI summaries can be wrong, so the quotes are shown for checking. Policies that load only through JavaScript or sit behind a login may not be readable. Server-side tracking can't be seen from a browser. The grade is a heuristic, not legal advice.

## Status

In development as a one-day hackathon build.

| Feature | Status |
|---|---|
| Tracking companies on the current page | Working |
| Tracking cookies on the current page | Working |
| A to F grade and toolbar badge, based on behavior only | Working |
| Overview: how many websites already have tracking cookies on you, and which sites contacted trackers since install | Working |
| Privacy policy summary with quotes | Not built yet |
| Policy versus behavior mismatches | Not built yet |
| Opt-out steps | Not built yet |
| Permission-request detection | Not built yet |

Until the policy features are built, nothing is sent to an AI provider and no API key is needed.

## Install

You need Node.js 22.12 or newer and Chrome 120 or newer.

```bash
npm install
npm run build
```

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and choose the `dist` folder.
3. Reload any page that was already open, then click the PermissionLens icon.

`npm test` runs the unit tests. `npm run build:trackers` refreshes the tracker list.

Planning documents are in [`docs/`](docs/): product requirements, architecture, scoring rules, build plan, AI disclosure, demo script and submission notes.

## Credits

Tracker data from the [DuckDuckGo Tracker Blocklists](https://github.com/duckduckgo/tracker-blocklists), built from Tracker Radar. AI via OpenAI, with OpenRouter as a fallback. Full disclosure in [`docs/AI_DISCLOSURE.md`](docs/AI_DISCLOSURE.md).

## License

MIT. See [`LICENSE`](LICENSE). The tracker list in `src/data/trackers.json` has its own non-commercial license. See [`src/data/README.md`](src/data/README.md).
