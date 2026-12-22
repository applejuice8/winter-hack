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

<p>
  <img src="docs/screenshots/mismatch.png" width="260" alt="Grade F: the sample site's policy says it shares nothing, but three tracking companies loaded">
  <img src="docs/screenshots/news-policy.png" width="260" alt="Privacy facts label listing what a news site collects">
  <img src="docs/screenshots/overview.png" width="260" alt="Overview of tracking companies across visited sites">
</p>

An **overview** also counts how many of the sites you visit contacted tracking companies, and which companies see you most. That list stays on your device.

## Install

You need Node.js 22 or later and Chrome 120 or later.

```bash
git clone https://github.com/applejuice8/winter-hack.git
cd winter-hack
pnpm install
pnpm build
```

Then open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked** and choose the **`dist/`** folder inside the project (for example `winter_hack/dist`, the one that contains `manifest.json`). Do not pick the project root or `public/`. `dist/` only exists after `pnpm build`. Reload any tabs that were already open.

**Try it without an API key.** Run `pnpm sample` and open <http://localhost:4173>, an invented site whose policy does not match what it does. Wikipedia, DuckDuckGo and The Star (Malaysia) also ship with a saved policy reading. For any other site, add an OpenAI or OpenRouter key in the extension's settings. Everything except the policy reading works without one.

**Tests:** `pnpm test` runs the unit tests. `pnpm test:e2e` checks the extension in your installed Chrome with a throwaway profile. `pnpm build:server && pnpm test:hosted` does the same for the shared-key server.

## Permissions

| Permission | Why |
|---|---|
| `webRequest` and access to all sites | See which companies each page contacts, and read its privacy policy. Nothing is blocked or changed |
| `cookies` | Count outside cookies and how long they last. Values are never stored |
| `tabs`, `activeTab` | Know which site the report is about |
| `storage` | Keep settings, saved policy readings and the overview on this device |

## Who it's for

- Everyday internet users who want a quick answer to "should I give this site my data?"
- Parents, older adults and students signing up for services.
- Journalists and researchers looking for evidence of privacy claims that don't hold up.

## What makes it different

- **It checks promises against behavior.** Comparing the policy with what the site does is the core idea, and the part existing tools don't do.
- **The AI doesn't decide the grade.** AI only reads the policy and extracts claims. The grade and the mismatch flags come from fixed, visible rules.
- **Claims are verified.** If the AI quotes something that isn't in the policy, that claim is discarded.
- **Private by design.** Behavior analysis happens in your browser. The AI provider gets the text of one privacy policy and the links on that page. If you use the Ask tab, it also gets your question, recent chat, and short parts of the report and policy. You can use your own API key, or the team can host a shared one on a small server that passes requests on without storing them ([setup](docs/SHARED_KEY.md)). Your browsing history is never sent anywhere.

## Limitations

AI summaries can be wrong, so the quotes are shown for checking. Policies that load only through JavaScript or sit behind a login may not be readable. Server-side tracking can't be seen from a browser. The grade is a heuristic, not legal advice.

## Status

A working one-day hackathon build, tested in Chrome 159.

| Feature | Status |
|---|---|
| Tracking companies, cookies and permission requests on each page | Works |
| A to F grade with every deduction explained, and a toolbar badge | Works |
| Finding and reading the privacy policy | Works, except on policies that need JavaScript to load |
| Policy summary, verified quotes and opt-out steps | Works for the bundled sites without a key. Live AI calls are tested with simulated replies only |
| Policy versus behavior mismatches | Works |
| OpenAI to OpenRouter fallback | Works in tests with simulated replies |
| Ask tab: questions about the report, answered from the report and the policy text with the passages shown. Choose OpenAI or OpenRouter and a model, with prices, checked against the provider's model list | Works in tests with simulated replies. Needs your own key |
| Overview of tracking across the sites you visit, and which sites already have tracking cookies on you | Works |

Planning documents are in [`docs/`](docs/): product requirements, architecture, scoring rules, build plan, AI disclosure, demo script and submission notes.

## Credits

Tracker data from [DuckDuckGo Tracker Radar](https://github.com/duckduckgo/tracker-radar) (CC BY-NC-SA 4.0, non-commercial). AI via OpenAI, with OpenRouter as a fallback. Full disclosure in [`docs/AI_DISCLOSURE.md`](docs/AI_DISCLOSURE.md).

## License

MIT for the code. See [`LICENSE`](LICENSE). `src/data/trackers.json` is derived from DuckDuckGo data and stays under CC BY-NC-SA 4.0.
