# Development workflow

Start from main on a short-lived branch. Install from the lockfile with npm ci. Run npm run dev and keep TypeScript strict. Run npm run format before the README checks. Submit a focused pull request with tests, screenshots for UI changes and migration or rollout notes. Squash after review and successful CI.

Use server components for initial reads and client components for interactions. Reuse shadcn/ui controls and CSS tokens. Check small screens, focus order, keyboard submission and failure states. Keep browser and mobile payloads aligned with OpenAPI.

Add Vitest cases for success, failure and authorization boundaries. Test policy changes in supabase/tests/database using distinct identities. Use a disposable local stack for migration replay. Never reset shared data. CI runs application checks and database tests independently.

For release, deploy migrations compatible with the current app before deploying code. Verify the production build with npm start, then perform the staging checks in security.md. Roll back application code if necessary and repair schemas with reviewed forward migrations.
