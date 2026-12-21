# Nerdo

A culture-driven social network in development. Phase 1 covers identity and private, editable profiles.

## Local setup

Use Node 22.19+ and npm. Docker is required for local Supabase. For hosted development see [integrations](docs/integrations.md).

1. Run `npm ci` and `npx supabase start`. First startup applies migrations.
2. Copy `.env.example` to `.env.local`. Set `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` and the server-only Postgres `DATABASE_URL` from `npx supabase status`. Use the key starting with `sb_publishable_`. Run `npm run db:check` to verify Prisma and RLS. TMDB is optional.
3. Run `npm run dev` and open [localhost:3000](http://localhost:3000).
4. Register at /signup. Open the local inbox printed by the CLI, confirm your email and sign in at /login. Complete /onboarding, edit /profile and sign out.

Without Supabase settings the public UI and build work. Valid requests needing Supabase return 503.

## Checks

Run `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm test` and `npm run build`. With the local stack running, run `npx supabase test db`. Use `npx supabase stop` when done.

## Project guide

- [Vision, requirements and roadmap](docs/product.md)
- [Architecture](docs/architecture.md) and [database](docs/database.md)
- [API conventions](docs/api.md) and [OpenAPI](public/openapi.json)
- [Integrations](docs/integrations.md) and [security](docs/security.md)
- [Development](docs/development.md) and [agent instructions](AGENTS.md)
