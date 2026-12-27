# Private web beta · decision runbook

**NO-GO for invitations · 27 Dec 2026.** Draft for Arpit's review. No deployment or publication authorized.

**Decision for Arpit.** Choose a Phases 1–2 preview with synthetic data, explicitly approve a separate Phase 3 staging evaluation, or postpone. The baseline below requires removing unsupported entry points and closing the corresponding routes before sharing. Production, Phase 4 and messaging stay out of scope.

## Evidence · 27 Dec 2026

- **Local main** was `3e10349`, eight commits ahead of local `origin/main` at `79cd60c` when checked. In isolation on Node 24.22.1, formatting, lint, typecheck and production build passed. Vitest passed 182 tests and skipped two opt-in live music tests. All 38 synthetic attribution checks passed across 19 views at 360 and 1440 px. Both [Foundation jobs](../../.github/workflows/ci.yml) passed for `79cd60c` only in the recorded [baseline evidence](release.md).
- **Staging** served `79cd60c` on localhost port 4317 with the three baseline migrations. One test account confirmed email, signed in, created a profile and collection, and reloaded the synthetic Wizard of Oz record. Watchlist status, a 4-star rating, diary entry and collection membership persisted. Taste showed three genres and a director. Independent signup, two-user privacy and sign-out/sign-in persistence remain unverified.
- **Discovery** returned HTTP 200 and 20 valid results each for movie trending, TV trending, movie search and TV search on staging. The separate live MusicBrainz check on `3e10349` stopped at HTTP 503 on the first artist search. A check after cooldown is pending. Fixtures establish presentation only.
- **Feed** had six focused offline passes at `3e10349`. [Route tests](../../tests/feed.test.ts) checked album and artist attachment resolution before writing. [Page tests](../../tests/feed-page.test.ts) checked opt-in, private defaults and internal links, attachment retention through login, and active navigation. The filter omitted 20 other cases. Mocked writes and rendered markup leave database policies and hosted feed behavior unverified.

## Staging and candidate preflight · pending approval

1. Freeze a clean candidate based on `3e10349`. Exclude local edits, draft migrations and untracked tests. Complete both CI jobs on the frozen SHA before staging changes. For Phases 1–2 retain the three staging migrations and skip steps 2–4. Test the feed exclusions in the navigation table.
2. For Phase 3, obtain explicit approval to extend the [local-only Expression scope](../expression.md#migration-preview) to Nerdo Staging alone. Confirm project `aztgvuccxqimixttuiwn`, a recovery point and exactly `20261221161030`, `20261221183000`, `20261222190000` in migration history. Stop on drift. Review the pending list from the clean candidate and require exactly the two files below.
3. Apply [20261224030000_expression.sql](../../supabase/migrations/20261224030000_expression.sql) first. It adds the profile ID/username constraint and eight RLS tables for opt-in participation. Then apply [20261224040000_expression_review.sql](../../supabase/migrations/20261224040000_expression_review.sql) for report references, active-member moderation and visible reply ordering. Stop on any failure. Keep the feed closed until both are recorded, RLS is verified on all eight tables and Expression remains outside the Data API. No moderator assignment is included.
4. On an approved private staging build, check the signed-in pre-join state, opt-in, an Only me post and its visibility after reload. With two consenting test accounts, verify a Members post, reply and heart. Record results before requesting feed inclusion and reviewing the navigation and privacy plan. Schema approval alone does not authorize invitations.
5. Obtain separate approval for Preview configuration, deployment and access. Record the protected deployment ID and exact SHA. Repeat the account checks on that candidate before inviting anyone.

## Visible navigation · proposed baseline

| Entry                                         | Routes                                                                                      | Required behavior                                                          |
| --------------------------------------------- | ------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| Wordmark, Home, footer                        | `/`                                                                                         | Guest, onboarding and member actions reach the correct destination.        |
| Join, Log in, Account                         | `/signup`, `/login`, `/onboarding`, `/profile`, `/profile/edit`                             | Confirm, resume, save, cancel and log out. Email only.                     |
| Discover, Movies, TV                          | `/catalog`, `/catalog/[id]`                                                                 | Search, open a title, save and return to results.                          |
| Artists, Albums, homepage album link          | `/catalog?kind=artist`, `/catalog?kind=release-group`, `/catalog/music/{artist,album}/[id]` | Include only after provider clearance. Otherwise exclude links and routes. |
| Library, diary shortcut, Taste                | `/library`, `/library?view=diary`, `/taste`                                                 | Check all Library tabs, collection detail and Taste evidence.              |
| Feed, My posts, Write a post, Private Spotify | `/feed`, `/api/v1/feed`, `/spotify`, `/spotify/local`                                       | Exclude from navigation, actions and direct access.                        |

## Pending gates · all must pass

- [ ] Require green application and disposable database CI on the frozen SHA. Run [README checks](../../README.md#checks) after `npm ci` on supported Node 22.x ≥22.19.0. Confirm `npx supabase test db` includes [Expression policies](../../supabase/tests/database/expression.test.sql) and run `npm run db:check` on the disposable stack only. Record versions and skips. Smoke-test `npm start` against the approved baseline separately.
- [ ] Verify Preview-only `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `DATABASE_URL`, `TMDB_ACCESS_TOKEN` and `APP_ORIGIN`. Check TLS, least privilege, stable HTTPS origin, exact login redirect and email delivery to intended testers.
- [ ] Require Vercel Authentication and named access. Check plan capacity. Verify signed-out and uninvited browsers cannot open pages or APIs on branch, deployment or alias URLs. No public links or protection bypasses.
- [ ] Complete the smoke test and review below. Keep a known-good protected deployment. Rehearse restoring it with the same baseline and recheck protection, login and saved data. On failure revoke access first. Never reverse shared migrations.

## Two-account smoke test · planned only

1. Use separate browser profiles and approved disposable accounts A and B. Confirm email, onboard with distinct handles, edit profiles and reload.
2. A saves a movie to Watchlist and Favourites, rates it 4.5, writes a review, adds a dated diary note and creates **A Picks**. Tick the collection to add the title.
3. B checks the same movie. Only public aggregates may be shared. Verify no A profile details, private entries, collections or Taste evidence. B saves different data. Recheck A in turn.
4. Reload, verify session renewal, log out and revisit protected pages. Sign back in separately and compare all saved values. Record pass/fail per account without identifying details. Stop on leakage or data loss.

## Review before inviting

- **Privacy draft.** Explain email, profile, private activity, public ratings aggregates and provider requests. Use synthetic content only. Propose deletion within seven days of beta close. Approve an owner, removal contact, backup expiry and [recovery checks](../security.md) first.
- **Providers.** Verify TMDB terms, storage permission, logo and notice in Credits. Review MusicBrainz usage limits, Wikidata credits and per-file Commons licenses. Omit uncleared artwork, including album covers. See [music sources](../music.md).
- **Feedback.** What did you try first? Where did you hesitate? What did you expect to stay private? What would bring you back?

## Ten UX rounds · only after backend gates pass

For each round, reproduce with fixtures, fix material issues only and retest by keyboard and on mobile and desktop.

1. Home and account-aware calls to action.
2. Signup confirmation and recovery copy.
3. Onboarding validation and conflict focus.
4. Navigation order and active location.
5. Discover filters and search reset.
6. Detail loading, missing artwork and return links.
7. Half-star rating and save feedback.
8. Diary dates and private-note clarity.
9. Collection membership and Library empty states.
10. Taste explanations, profile editing and logout recovery.
