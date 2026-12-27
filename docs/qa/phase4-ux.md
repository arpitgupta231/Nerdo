# Phase 4 local UX review

Base 275f667. Three independent code reviews covered rounds 1–3, 4–7 and 8–10. The integration retest used Chrome with reduced motion, synthetic viewers, intercepted catalogue responses and disposable local data. Each of the 13 screens has before and after PNGs at 320, 390, 768 and 1440 px in the local ten-rounds folder. Files use the screen name and width, for example `after/feed-320.png`. Each set has a report.json. No horizontal overflow appeared in the final captures.

1. **Home and footer** — A failed viewer lookup hid signup actions. Simulated 503 now leaves both signup links available. Desktop contents stayed on one row.
2. **Signup and onboarding** — Header login lost the diary destination. Both login links now preserve it. Onboarding was inspected visually only.
3. **Discover** — Unsubmitted text survived a category switch. The field now matches the Summer query. Repeated failure restores focus to Try again. No separate skeleton change.
4. **Movie and TV** — Rapid keyboard input could move focus past the saved rating. The movie fixture recorded one 2.5 save with selection and focus both at 2.5. TV shares the control and had layout coverage.
5. **Artist and album** — Returning from a later release lost the artist. Keyboard return restored the Coastal query and focused Tides at Night in the expanded list.
6. **Library and diary** — Two Delete log controls still share a name. Cancel preserved both entries. The user-edited Library file is excluded. Resolve labels separately.
7. **Profile and Taste** — Same-name evidence links now include available type and year. A component fixture covers ambiguous names. Profile had layout coverage only.
8. **Feed and composer** — Escape on an empty Members post now resets to Only me. A real draft retained Members. Tag submission was outside this retest.
9. **Communities and matches** — Clarified rejoining and what others can infer from shared picks. Keyboard selection stopped at five and replacing one succeeded.
10. **Cross-page access** — Adjusted narrow Feed navigation, focus indication and reply link targets. Skip navigation reached main. Screen-reader output and physical touch remain unverified.

Before release, run candidate CI and repeat signed-in persistence, audience, topic and matching checks on an approved isolated target. These results cover local fixtures only.
