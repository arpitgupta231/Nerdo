# Private web beta · decision runbook

**NO-GO for invitations · 27 Dec 2026.** Draft for Arpit's review. No deployment or publication authorized.

**Verified.** Both [Foundation jobs](../../.github/workflows/ci.yml) passed at `79cd60c`. Staging had the [three baseline migrations](release.md). After the email limit cleared, confirmation and login succeeded for one account. Profile creation was user-reported. At `3508deb`, local checks and build passed on Node 24.22.3 with 173 tests passed and two live tests skipped.

**Decision requested.** Restrict the preview to Phases 1–2 with synthetic data, or postpone. Staging lacks both Expression migrations. Exclude unsupported routes and every entry point before sharing. Keep public production, Phase 4 and messaging out of scope.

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

- [ ] After approval, base `release/private-beta` on clean `3508deb`. Review scope exclusions, omit local edits and drafts, record final SHA and deployment ID. Freeze that SHA.
- [ ] Require green application and disposable database CI on that SHA. Run [README checks](../../README.md#checks) after `npm ci` on supported Node 22.x ≥22.19.0. Record versions and skips. Smoke-test `npm start` against the approved baseline separately.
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
