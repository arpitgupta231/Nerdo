# Protected production release checklist

This is a decision runbook, not approval to merge or open Nerdo to the public. The earlier [private-beta notes](private-beta.md) are historical. Recheck the following for the actual release SHA.

## Verified baseline and limits

At `b1c8d3994349a53a2805b9a3d0194eb86119a18b`, [Foundation CI run 52757353282](https://github.com/arpitgupta231/Nerdo/actions/runs/52757353282) passed both the application (format, lint, types, tests and production build) and disposable Supabase database jobs. The protected Preview included profile favourites, matching within Taste and the earlier mobile navigation/Community work. It was not merged at the time. Its ready deployment and fixture coverage are not equivalent to actual authenticated mobile or production tests. Perform new checks for any later SHA.

Previous staging email/password and two-member isolation smoke tests were user-reported; the prior production schema recovery rehearsal passed on an isolated restore. Production Google login and new onboarding have not been verified end to end. A provider-enabled flag, callback configuration or successful CI is not an OAuth success.

## Before approving a merge or production build

- [ ] Create a single reviewed pull request for the complete candidate (or review coordinated PRs as appropriate), exact source tree and both green CI jobs. Verify no unrelated drafts, credentials, backup files or temporary evidence are included. Test the final protected Preview on an actual phone.
- [ ] Read current project metadata: verify exact Vercel team/project, main is the production branch, the intended main/Preview Git SHAs, canonical HTTPS origin, and **All Deployments** Vercel Authentication. Do not weaken protection, broaden team membership, share bypass links or publish the protected Preview.
- [ ] Verify production and Preview remain separate Supabase projects. Check production connection, TLS verification, least privilege, pool capacity, schema/migration history and Auth redirect settings. Check configuration presence/scope only; never log or export secret values. No hosted migration is implied by a code merge.
- [ ] Complete final protected Preview Redis QA before the approved free-resource cutover. Verify shared cache/coordination, quotas/costs, provider failure handling and Preview's non-Redis fallback with simulated or isolated requests; never hammer upstreams or use real member activity for load tests. Follow the Redis cutover below, not simultaneous use across environments.
- [ ] Obtain a fresh approved recovery export, its verified restoration, retention arrangement and owner from [backup and recovery](../ops/backup-recovery.md).
- [ ] Verify provider licenses/credits, privacy/retention and support/contact details, moderation, data removal process, and no secret exposure in client assets. Do not publish a policy with placeholders or a personal contact address without owner approval.
- [ ] Obtain explicit approval for the exact PR merge knowing it may start a protected production deployment. Save the last eligible production deployment ID, Git SHA, migrations and sanitized configuration provenance beforehand.

## Redis cutover after final Preview QA

The owner approved moving the existing free Upstash Redis resource from Preview to Production at release, not provisioning another paid resource. Reconfirm the exact resource, free plan and environmental bindings immediately before the change. Do not perform it while final protected Preview QA needs the shared cache/limiter.

1. Record resource identity, existing attachment targets, sanitized configuration names and the rollback procedure. Finish Preview testing and stop traffic against active older Preview deployments before changing attachment targets.
2. Change the integration binding to **Production only**. Verify configuration metadata: Production has the expected server-only URL/token names, Preview and Development do not. Do not read or move secret values into another store, enable paid add-ons or flush/clear existing data. Confirm Preview's new builds use their documented local/non-Redis fallback rather than the live production resource.
3. Previously built previews may retain historical environment values. Verify old Preview deployments cannot continue using the resource before opening Production. If detachment alone does not revoke their access, keep the release protected and seek approval for a provider-supported access revocation or rotation; never silently rotate or remove deployments.
4. Build the approved candidate anew for Production so it receives the changed environment. Verify the exact commit, project and all-deployments protection, then perform a controlled cache miss/fill/hit and rate-limit failure-path smoke using non-personal data. Do not generate provider load to force a rate limit.
5. If production cannot safely use Redis, keep protected, restore known-good app routing when authorized and review the attachment/configuration separately. Earlier builds retain their initial environment values; do not assume a Vercel rollback revokes old Redis access or applies current environment variables.

## Production smoke after the protected deployment is ready

Use the exact approved canonical origin, not a Preview or guessed alias. Record candidate SHA, Vercel deployment ID, environment, UTC timestamp, route, expected/actual outcome and pass/fail. Do not record emails, tokens, responses with personal data, or private screenshots. If the phone cannot complete a test, mark it unverified. Use two separately approved disposable QA accounts only; never use another member's credentials or change real members' records.

1. In a signed-out/incognito browser, confirm the canonical domain and generated deployment URL require Vercel Authentication. Confirm separately that an authorized browser reaches the app while Vercel protection remains on. A protection redirect says nothing about application authorization.
2. On the authorized browser, open `/login`. Verify deliberate Google consent uses the correct production Supabase project and returns to the exact allowed `/auth/callback` on the canonical HTTPS origin. Cancel once and check recovery. Complete new-account onboarding and username validation, reload Profile, log out, then sign in again. Test an existing member path separately. Any expired email, quota, unverified Google account or authorization problem is a blocker rather than a prompt to relax Auth rules.
3. In independent browser sessions, A and B each save/rate a movie and an exact album edition; select a favourite and clear a rating without affecting the other. Check both profile favourite shelves and links, Library, Taste evidence, diary and collections against each account. Verify B cannot see A's private entries/posts/notes and vice versa. Check public rating aggregates without leaking identity. Reload and return after logout/re-login; verify no cross-account hydration or cache persistence.
4. Join Feed with both accounts, save a private review, a Followers post and a Feed post, tag media, reply/react and follow. Confirm the main Feed includes your own shared reviews and excludes your Only me reviews and standalone posts. Profile Posts shows the author’s linked posts. Confirm that a new private Library review has no post and that unfollowing revokes access to Followers posts. Join, leave and rejoin a community through `/feed/communities`; verify topic visibility and pre-join isolation. Test Discover community results, blocks/reports and opt-in Taste matching at `/taste?view=matching`; only mutually shared genres appear, and turning matching off removes participation. Do not broaden audience rules to pass a test.
5. On a real phone, check light/dark theme, avatar initials/fallback, touch targets, all three favourite slots/empty states, recent search, tag dropdown, route loader, back/forward, empty/unavailable provider results. Ensure navigation does not expose another account's history, profile or avatar.
6. Confirm protected guest and authenticated endpoints use appropriate statuses and private/no-store responses. Ingress/provider errors should produce clear bounded failure/retry behavior. Inspect sanitized Vercel and database logs for recurring 5xx, TLS/auth errors, forbidden responses, timeouts, connection pressure or rate-limit regressions. Do not print request bodies, secrets, cookies or identifying data.
7. Ask the owner before removing disposable QA data. Verify cleanup only for those synthetic records and accounts, and preserve non-identifying evidence.

## Rollback and release decision

If privacy, authentication, data integrity, rate limits or repeatable errors fail a gate, keep the deployment protected and do not invite users. Preserve evidence and the exact deployed SHA. Obtain authorization before changing deployment routing or configuration.

For a bad production build, the [Vercel Instant Rollback guide](https://vercel.com/docs/instant-rollback) explains that Hobby can revert only to the immediately preceding production deployment. A Preview is not an eligible production rollback point. Verify the stored rollback deployment remains eligible, its environment values still work, and its schema compatibility before using it. Rolling back reassigns the domain to a prior build; it does not restore the database or apply newly changed environment values. Keep previous deployments until sign-off.

Recheck protection, canonical URL, OAuth, data isolation, and read/write behavior after rollback. Do not reverse shared migrations or restore production data to repair an application bug. Fix source via a reviewed PR and forward-compatible migrations only; re-enable normal production assignment through a separately approved promotion when verified.

Private-beta invitations or opening public access are separate from the merge and successful protected deployment. Begin with a small explicit tester cohort, approved access method and feedback contact; preserve rollback readiness. The owner decides whether and when to broaden access only after all gates pass.
