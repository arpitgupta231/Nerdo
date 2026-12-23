# Nerdo UI audit — 23 December 2026

Chrome 159.0.8154.113 via Playwright, Windows, clean contexts, isolated Next.js 16.5.3 production build of `7810077` including unstaged Library and Taste work. Reviewed the four prior screenshots and captured two new PNGs with Playwright. The table and numbered findings below describe the baseline.

| Check                                                 | 320 × 720      | 375 × 812      | 1440 × 900     |
| ----------------------------------------------------- | -------------- | -------------- | -------------- |
| Discover category links                               | 3 + 1          | 3 + 1          | One row        |
| Keyboard order, activation and contrast               | Pass           | Pass           | Pass           |
| Disabled Spotify main landmarks                       | 2              | 2              | 2              |
| Collections fixture with two cards open               | Repeated names | Repeated names | Repeated names |
| Taste fixture headings, disclosure and horizontal fit | Pass           | Pass           | Pass           |

## Findings in priority order

1. **Medium — Collections actions lack context.** Open Manage on two cards with Enter and Space. Chrome’s accessibility tree lists repeated “New name”, “Rename” and “Delete” controls. Someone navigating by control name cannot tell which collection a destructive action targets. In `src/components/culture/library.tsx`, append the collection name as visually hidden text to Manage, Rename and Delete. Set the input label to “New name for {name}”. Verify each card independently in the accessibility tree.
2. **Medium — Spotify duplicates the main landmark.** Visit `/spotify` with the preview disabled. The layout’s `main#main` contains a second main, giving landmark navigation two destinations for the same content. Replace the page-level main in `src/app/spotify/page.tsx` with a named section using the layout?s padding. Keep the layout’s skip-link target. Verify one main.
3. **Low — Albums wraps alone.** From Home, choose Discover and Tab from the search field through the category links. At both phone widths Albums sits alone beneath Movies. Its focus outline touches the selected Movies pill at 320px. No horizontal scroll or blocked interaction. In `src/components/culture/catalogue.tsx`, use a full-width two-column grid below 405px with an 8px gap. Keep the existing flex row above that width, DOM order and 44px targets. Verify two balanced rows at both phone widths.
4. **Low — Collections focus outline crosses the next field.** At 375px open Manage with Space and leave focus on the summary. Its blue outline overlaps the rename input’s top border. Add 8px top margin to the disclosure form in `library.tsx` and check the outline remains clear when open.

## Verification boundaries

- Discover used the homepage navigation, typed searches and keyboard-expanded results. Category text measured 16.38:1 in both states. The 3px blue focus outline measured 6.93:1 against the cream background. Tab order followed Search, Movies, TV shows, Artists, Albums. Enter opened Albums.
- Each viewport produced one artist search, one album search and one detail request for each. The earlier development duplicates did not recur. Playwright intercepted the catalogue APIs with fixtures, so these counts measure browser requests only.
- Taste and Collections used standalone component previews with synthetic data. Taste’s disclosure opened by keyboard and its heading sequence was intact. No signed-in route, screen reader, live provider, account change or hosted write was tested.
- New Chrome evidence is in `%TEMP%\nerdo-final-52a2e927-2ea4-4fe8-987a-f2737de7af71\png` as `discover-320.png` and `collections-375-fixture.png`. Prior screenshots remain in `%TEMP%\nerdo-shots-1726d5ea-116f-4265-8957-0836e9f67ecf\png`.

## Fixes and follow-up verification

The independent Gemini Helium review confirmed the narrow Discover layout and duplicate Spotify landmark, identified redundant page padding and raised a Collections refresh concern. Before editing, a simulated successful create at all three widths added the card but left focus on the document body and an empty status region. The keyed request component had remounted the form and its announcement.

Chrome 159 via Playwright exercised the isolated Next.js development copy at 320 × 720, 375 × 812 and 1440 × 900. The following checks passed at each size.

- Discover used a two-by-two grid on both phones and one desktop row. All four links remained 44px tall. Tab followed the visual order and Enter activated Albums. The grid uses 8px gaps below 405px.
- Disabled Spotify used a named section inside the layout’s single main. Removing the extra page padding aligned the heading with the 20px mobile gutter.
- Collections used the collection name in each disclosure, input and action’s accessible name. Keyboard opening with Enter and Space left 8px between the summary and field, clearing the 7px focus outline and offset.
- The Collections panel now owns the live region outside the refreshed subtree. Synthetic create, rename and delete each kept the same status node showing “Saved”. Create and delete restored focus to the collection-name field. Rename returned it to the renamed disclosure. The check used the browser DOM and accessibility tree. Spoken output was not tested.

The fixture used an isolated component page and intercepted requests with in-memory data. No accounts, hosted writes or Spotify authorization were involved. New Playwright screenshots are in `%TEMP%\nerdo-fixed-7e8a542a-57cf-40af-9be5-cf62726fc59f\png` as `discover-320.png`, `collections-375-fixture.png` and `spotify-disabled-375.png`. The Collections screenshot includes the working copy’s independent card styling.

The browser checks also passed with the selectively staged Library file, excluding unrelated card styles. Formatting, lint, typecheck and the production build passed. Vitest passed 87 tests and skipped two opt-in live tests. Docker was unavailable for Supabase integration checks.

## Final visual review

Astra reviewed 16 fresh Chrome 159 / Playwright PNGs, then recaptured the eight affected views after **one repair cycle**. The 320px collection prompt clipped, so the form stacks below 390px. Expanded music details now start 12px below the focused row. The second inspection found no remaining clipping, horizontal overflow or focus collisions. Text hierarchy and spacing held across the matrix.

| View             | 320 × 720    | 390 × 844   | 768 × 1024  | 1440 × 900    |
| ---------------- | ------------ | ----------- | ----------- | ------------- |
| Discover         | 2 × 2        | 2 × 2       | One row     | One row       |
| Collections      | Stacked form | Inline form | Two columns | Three columns |
| Taste            | Stacked      | Stacked     | Two columns | Two columns   |
| Spotify disabled | Clear        | Clear       | Clear       | Clear         |

Visual sign-off covers these Chrome captures only. Skydive sign-off was unavailable. Discover used fixture results, Collections and Taste used synthetic previews, and Spotify stayed disabled. No signed-in or live provider checks were repeated.
