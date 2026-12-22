# Architecture

A single Next.js App Router deployment serves pages and versioned HTTP endpoints. Supabase supplies identity, Postgres and private object storage.

1. Pages use server-side viewer lookup for redirects and initial state. Client forms submit JSON to the same origin.
2. Handlers delegate transport checks, JSON parsing and error formatting to src/lib/api. Strict Zod schemas live in src/modules/validation.ts.
3. Auth and viewer modules coordinate use cases. Server rendering calls the viewer service directly to avoid a loopback HTTP request.
4. The repository uses Prisma with an authenticated transaction and a verified user ID. One upsert handles first save and replacement. PostgreSQL generates both timestamps. Preserve the dbgenerated defaults when refreshing the model because the authenticated role cannot write timestamp columns. Constraints and RLS enforce invariants under concurrency.
5. Provider adapters map validated upstream data into application-owned types. The catalogue store resolves external IDs and imports metadata. Library and taste modules use internal UUIDs. Parameterized SQL runs through Prisma transactions. Only fixed catalogue queries use the database login directly.

The proxy refreshes cookies. Protected reads still verify identity. Native clients manage tokens through Supabase Auth and use REST independently of React and cookies. Keep future domains in focused modules until scaling or ownership warrants separate services.
