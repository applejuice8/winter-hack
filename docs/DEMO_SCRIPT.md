# Demo Video Script

Target length: 2 minutes 30 seconds. Screen recording with voiceover. Record the **production build** loaded unpacked, with demo sites pre-cached so nothing depends on live API calls.

## Before recording

- [ ] Load `dist/` as an unpacked extension.
- [ ] Options page has the OpenAI key set, and the OpenRouter key set for the fallback beat.
- [ ] Demo sites chosen (see below) and their summaries cached.
- [ ] Browser window at 1080p, bookmarks bar hidden, other extensions disabled or hidden.
- [ ] Clean profile with no personal tabs.

## Demo sites

These work without an API key.

| Role | Site | What it shows |
|---|---|---|
| Mismatch | `pnpm sample`, then <http://localhost:4173> | Grade F. Both mismatch flags, and location requested on load. **Say on camera that this site is invented.** |
| Tracker-heavy | thestar.com.my | Grade D or F, more than ten tracking companies. Its policy discloses sharing, so there is no mismatch |
| Privacy-friendly | en.wikipedia.org or duckduckgo.com | Grade A |

We did not find a well-known site with a clear mismatch in a short survey, so do not claim one.

## Script

| Time | On screen | Voiceover |
|---|---|---|
| 0:00 to 0:15 | A long privacy policy scrolling | "Nobody reads privacy policies. And even if you do, you can't see what the site is actually doing in your browser." |
| 0:15 to 0:30 | Extension icon, then the name PermissionLens | "PermissionLens is a Chrome extension that reads the policy, watches the site's behavior, and tells you when they don't match." |
| 0:30 to 1:00 | Open the tracker-heavy site. Badge shows a grade. Open the popup and show the deductions and the trackers grouped by company | "Here's a news site. The badge turns red straight away. Before any AI is involved, the extension has counted the third-party companies loading here and shows exactly why the grade dropped." |
| 1:00 to 1:40 | Policy summary appears. Expand a claim to show the quote. Show the mismatch flag with the policy sentence beside the tracker list | "It then reads the privacy policy and summarizes it in plain language. Every claim carries a quote from the policy. And on our sample site, the policy says it doesn't share data with third parties, while three tracking companies loaded on the page." |
| 1:40 to 2:00 | Open a site that asks for location on load; show the "before any interaction" flag | "It also catches permission requests. Our sample site asked for your location before you clicked anything." |
| 2:00 to 2:15 | Privacy-friendly site, green grade, then the overview | "A site that keeps its promises gets a good grade, so the tool isn't just alarmist." |
| 2:15 to 2:30 | Options page, then the README architecture diagram | "Analysis runs on your device. The AI provider gets only the policy, and what you ask about it or the report, using your own key, with OpenRouter as a fallback. The grade itself comes from transparent rules, not from the AI." |

## Optional fallback beat (15 seconds)

Set an invalid OpenAI key, reload the popup, and show the summary still arriving via OpenRouter. Use this only if it works reliably in rehearsal.

## Recording notes

- Rehearse once before recording. Cut the video if any live call is slow.
- Zoom the popup to 125 percent if text is hard to read at 1080p.
- Do not show API keys on screen. Blur or crop the options page.
- Upload and put the link in `SUBMISSION.md`.
