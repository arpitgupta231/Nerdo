# Release evidence and manual QA

## Baseline at `79cd60c` · 27 December 2026

- **CI passed.** Both Foundation jobs were green for this commit. Application checks cover formatting, lint, types, unit tests and the build. Database checks use a disposable local Supabase stack. See the [workflow](../../.github/workflows/ci.yml) and [local commands](../../README.md#checks).
- **Staging verified.** Migration history contained only `20261221161030`, `20261221183000` and `20261222190000`. The app started and the signed-out homepage, login and signup pages rendered with HTTP 200. This smoke check used Node 22.17.1, below the supported minimum. Repeat on a supported runtime before sign-off.
- **Blocked.** A manual signup returned HTTP 429 from Auth's email send limit. A rendered form does not establish confirmation delivery or a working session. Check for an existing confirmation message before a manual retry after the quota resets.

## Candidate checklist

Record the commit, Node and npm versions, date, check results and any skips for each candidate. Keep personal data and credentials out of evidence. A fixture pass covers presentation only.

- [ ] Confirm both CI jobs passed for this exact commit. Build and start the production preview on a supported Node version.
- [ ] Check Home → Discover → title → back to results. Verify keyboard focus, narrow layouts, enlarged text and readable empty and unavailable states.
- [ ] On approved staging, confirm email delivery and sign in with a disposable test account. Complete onboarding, edit the profile and reload to verify persistence.
- [ ] Save a rating, log a diary entry and add a title to a collection. Reload Library, verify each change and check Taste against the saved titles.
- [ ] Sign out, sign back in and confirm the saved profile and library remain available. Record any blocked steps as unverified.
- [ ] Review [release checks](../security.md) separately. The staged baseline does not establish readiness for member feed features or production deployment.
