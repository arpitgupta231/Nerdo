# Nerdo

A culture-driven social network in development. Phase 3 adds an opt-in [member feed](docs/expression.md) for local testing.

## Local setup

Use Node 22.19+ and npm. Docker is required for local Supabase. For hosted development see [integrations](docs/integrations.md).

1. Run `npm ci` and `npx supabase start`. First startup applies migrations.
2. Copy `.env.example` to `.env.local`. Set `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` and the server-only Postgres `DATABASE_URL` from `npx supabase status`. Use the key starting with `sb_publishable_`. Run `npm run db:check` to verify Prisma and RLS. Set `TMDB_ACCESS_TOKEN` for discovery and details.
3. Run `npm run dev` and open [localhost:3000](http://localhost:3000).
4. Register at /signup. Open the local inbox printed by the CLI, confirm your email and sign in at /login. Complete /onboarding, edit /profile and sign out.

5. Browse /catalog and open a movie or show. Sign in to rate, review or log a viewing. Check /library and /taste.

Without Supabase settings the public UI and build work. Valid requests needing Supabase return 503.

## Checks

Run `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm test` and `npm run build`. With the local stack running, run `npx supabase test db`. Use `npx supabase stop` when done.

## Project guide

- [Vision, requirements and roadmap](docs/product.md)
- [Architecture](docs/architecture.md) and [database](docs/database.md)
- [API conventions](docs/api.md) and [OpenAPI](public/openapi.json)
- [Integrations](docs/integrations.md) and [security](docs/security.md)
- [Development](docs/development.md) and [agent instructions](AGENTS.md)

- [Catalogue](docs/catalog-api.md), [library](docs/library-api.md) and [taste](docs/taste.md)

## Credits

[![TMDB](public/tmdb.svg)](https://www.themoviedb.org/)

This product uses the TMDB API but is not endorsed or certified by TMDB.
