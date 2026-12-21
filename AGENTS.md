# Nerdo contributor instructions

Read README.md and relevant docs before editing. Check git status and preserve existing work. Stay within the approved phase. Roadmap proposals need approval.

- Keep HTTP translation in route handlers and src/lib/api, use cases in src/modules, persistence in repositories and third-party code in adapters.
- Update public/openapi.json, validation and tests together. Derive identity on the server.
- Keep strict TypeScript. Reuse UI primitives and theme tokens. Check keyboard access and narrow screens.
- Add forward SQL migrations and policy tests for schema changes. Never reset a shared database or weaken RLS to fix access.
- Keep credentials out of source, fixtures and logs. Document variable names in .env.example.
- Run README checks and report any unavailable integration checks.
