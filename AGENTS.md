# Nerdo contributor instructions

Read README.md and relevant docs before editing. Check git status and preserve existing work. Stay within the approved phase. Roadmap proposals need approval.

- Keep HTTP translation in route handlers and src/lib/api, use cases in src/modules, persistence in repositories and third-party code in adapters.
- Update public/openapi.json, validation and tests together. Derive identity on the server.
- Keep strict TypeScript. Reuse UI primitives and theme tokens. Check keyboard access and narrow screens.
- Add forward SQL migrations and policy tests for schema changes. Never reset a shared database or weaken RLS to fix access.
- Keep credentials out of source, fixtures and logs. Document variable names in .env.example.
- Run README checks and report any unavailable integration checks.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
