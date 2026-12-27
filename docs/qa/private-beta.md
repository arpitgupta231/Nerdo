# Private web beta · decision runbook

**NO-GO for invitations · 28 Dec 2026.** Phase 4 is required before release. Staging remains on the Phase 3 candidate. No deployment or publication is authorized.

## Evidence

- **Phase 3 candidate.** Both [Foundation jobs](https://github.com/arpitgupta231/Nerdo/actions/runs/52121424253) passed at `2f9066d`. Staging recovery was rehearsed locally before the two Expression migrations. All eight Expression tables had RLS and the schema was excluded from the Data API. The staging build passed 182 tests with two live music skips.
- **Signed in, user reported.** Two staging accounts opted in. B could not see A’s Only me post but could see A’s Members post. A saw B’s reply and heart. The user confirmed two-way Library isolation, refresh persistence and persistence after signing back in. These results were not independently witnessed.
- **Signed out, independently reported.** A separate reviewer reported 23/23 catalogue, account and social checks passing. This covers guest behavior only.
- **Phase 4, local fixtures only.** Synthetic members joined Movies, selected overlapping genres, saw a Members post and excluded a private post. A member left Movies and withdrew from matching. Search fixtures checked four media types. The [new policy test](../../supabase/tests/database/discovery.test.sql) ran on PGlite with simulated Supabase roles. No hosted Phase 4 verification yet.

Earlier catalogue evidence at `3e10349` included 38 synthetic attribution checks and a live MusicBrainz artist search that stopped at HTTP 503. The local UI fixtures do not establish live availability.

## Staging and candidate preflight

1. Freeze the exact Phase 4 SHA, excluding local drafts. Require both CI jobs and a fresh verified recovery point. Obtain separate staging approval and check the pending migration list before any changes.
2. Recheck the Phase 3 flows below. Have both members join one topic. Check that private, unrelated and pre-join posts stay out. Verify tagged Members posts, replies, hearts, leaving and rejoining. Confirm reports and blocks still work.
3. Test matching off by default, no overlap, ties, different overlap counts, editing and opting out. Verify only shared choices appear. Ask each tester whether the ordering felt relevant. Record consent, abuse-prevention and relevance findings before inviting anyone.
4. Obtain separate approval for Preview configuration, deployment and access. Record the protected deployment ID and SHA. Repeat the checks on that candidate.

## Visible navigation · proposed baseline

| Entry                                | Routes                                                                                      | Required behavior                                                          |
| ------------------------------------ | ------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| Wordmark, Home, footer               | `/`                                                                                         | Guest, onboarding and member actions reach the correct destination.        |
| Join, Log in, Account                | `/signup`, `/login`, `/onboarding`, `/profile`, `/profile/edit`                             | Confirm, resume, save, cancel and log out. Email only.                     |
| Discover, Movies, TV                 | `/catalog`, `/catalog/[id]`                                                                 | Search, open a title, save and return to results.                          |
| Artists, Albums, homepage album link | `/catalog?kind=artist`, `/catalog?kind=release-group`, `/catalog/music/{artist,album}/[id]` | Include only after provider clearance. Otherwise exclude links and routes. |
| Library, diary shortcut, Taste       | `/library`, `/library?view=diary`, `/taste`                                                 | Check all Library tabs, collection detail and Taste evidence.              |
| Feed, My posts, Write a post         | `/feed`, `/api/v1/feed`                                                                     | Verify tag search, audiences, membership and moderation.                   |
| Communities and taste matches        | `/communities`, `/feed?community=movie`, `/api/v1/discovery`                                | Participation is optional and reversible.                                  |
| Private Spotify                      | `/spotify`, `/spotify/local`                                                                | Exclude from the beta.                                                     |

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
