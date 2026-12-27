# Nerdo

A culture-driven social network in development. The opt-in [member feed](docs/expression.md) supports catalogue tags. Phase 4 adds [communities and taste matches](docs/discovery.md) for local testing.

## Local setup

Start in a clean checkout. Use Node **22.19.0 or newer** with npm. To match CI, choose the latest 22.x patch at or above that minimum. Check `node --version` and `npm --version` in the terminal that will run the app. Docker is only needed for the local Supabase stack.

Run `npm ci` from the repository root. This installs the locked dependencies and generates the Prisma client. Run `npm run dev` and open [localhost:3000](http://localhost:3000). Without provider configuration you can inspect the public shell and build the app. Requests that require Supabase can return 503.

### Full local setup

1. With Docker running, run `npx supabase start` from the clean checkout. First startup applies the checkout's migrations to the local stack.
2. For a new setup, copy `.env.example` to `.env.local`. Use the local API URL, publishable key and Postgres URI from `npx supabase status` for `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` and server-only `DATABASE_URL`. Keep the status output private. Movie and TV discovery also require `TMDB_ACCESS_TOKEN`. See [integrations](docs/integrations.md).
3. Start the app with `npm run dev` after configuration. Register at `/signup`, confirm in the local inbox shown by the CLI and sign in at `/login`.

## Checks

Run the [Foundation workflow](.github/workflows/ci.yml) application steps in order after `npm ci`. Use a checkout without a running dev process for the production build.

```sh
npm run format:check
npm run lint
npm run typecheck
npm test
npm run build
```

After a successful build, run `npm start -- --hostname 127.0.0.1 --port 3100` for a local production preview at [127.0.0.1:3100](http://127.0.0.1:3100). Stop that preview with Ctrl+C.

The database job is separate. With the disposable local stack running, run `npx supabase test db`, then `npm run db:check` with the matching local `DATABASE_URL`. An exported variable takes precedence over `.env.local`. Stop only your own stack with `npx supabase stop` when finished.

See [release evidence and manual QA](docs/qa/release.md) before promoting a build.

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
