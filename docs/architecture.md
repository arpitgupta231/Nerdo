# Architecture

A single Next.js App Router deployment serves pages and versioned HTTP endpoints. Supabase supplies identity, Postgres and private object storage.

1. Pages use server-side viewer lookup for redirects and initial state. Client forms submit JSON to the same origin.
2. Handlers delegate transport checks, JSON parsing and error formatting to src/lib/api. Zod schemas live in the corresponding modules.
3. Auth and viewer modules coordinate use cases. Server rendering calls the viewer service directly to avoid a loopback HTTP request.
4. The profile repository uses Prisma with an authenticated transaction and a verified user ID. One upsert handles first save and replacement. PostgreSQL generates both timestamps. Preserve the dbgenerated defaults when refreshing the model because the authenticated role cannot write timestamp columns. Constraints and RLS enforce invariants under concurrency.
5. Provider adapters map validated upstream data into application-owned types. The catalogue store resolves external IDs and imports metadata. Library and taste modules use internal UUIDs. Parameterized SQL runs through Prisma transactions. Only fixed catalogue queries use the database login directly.

The proxy refreshes cookies. Protected reads still verify identity. Native clients manage tokens through Supabase Auth and use REST independently of React and cookies. Keep future domains in focused modules until scaling or ownership warrants separate services.

## Unified catalogue experiment

This branch keeps two provider-independent contracts. `CatalogProvider` supplies screen metadata for import. `EditionProvider` supplies read-only artists, releases and tracks. An album here represents one edition. The kinds have different fields, pagination and write permissions. The adapters translate upstream payloads into these types and retain the existing v1 routes.

The shared `CatalogSource` validates the provider, kind and external ID used for optional descriptions. A Nerdo title UUID remains the key for member data. A Wikidata item is evidence for display only. It never creates or updates a mapping. See the [experiment notes and release gates](qa/unified-catalogue.md).

## Data paths and limits

- Browser writes use same-origin JSON and HTTP-only Supabase session cookies. Native clients send bearer tokens. The server verifies the user and rejects anonymous identities. A profile row marks onboarding complete. Member repositories use asViewer to set the authenticated role and verified subject for one Prisma transaction. RLS filters rows and column grants limit changes.
- TMDB movie and TV identifiers map to internal title UUIDs. Library entries belong to a member and title. Diary rows represent individual viewings. Collection membership uses an owner and collection key. Rating triggers maintain aggregate counts and averages. Taste is computed from the viewer's ratings, favourites and viewing counts. The private portrait adds examples without changing the v1 summary.
- Discover uses the US iTunes catalogue for artists, editions and tracklists. Existing MusicBrainz artists and release groups use provider UUIDs. Historical album details can resolve a representative release and tracklist. Cover Art Archive thumbnails remain on historical pages. Spotify is a separate loopback-only, session-bound preview. Plays never enter Taste or the feed.
- Expression membership is opt-in. Posts hold original text and an optional catalogue reference. Follows and bilateral block checks determine visibility alongside the audience. Replies and hearts depend on a visible post. Reports snapshot visible text for independent moderation. See [Expression](expression.md).
- The indexed feed cursor uses creation time and UUID. Replies use the same ordering through a visible reply ID. Library pages still use offset and window counts. Deep pages, substring handle search, per-post counts and full-history Taste reads need measurement at scale. The four-connection pool and provider pacing are per process. Import and viewer paths still share a login. See [database rollout](database.md) before any hosted deployment.
