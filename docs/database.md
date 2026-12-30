# Database

## Prisma and Supabase

Supabase SQL migrations own the schema, foreign keys, grants, triggers and policies. Never run Prisma Migrate or Prisma db push against this database. After a migration, inspect the relevant columns with `npx prisma db pull --schemas public,auth --print`. Keep only the profile model in prisma/schema.prisma. The Auth foreign key stays in SQL. Run `npm run db:generate` and `npx prisma validate`. npm ci generates the client automatically.

Prisma uses the pg adapter with up to four connections per server process (default 4). An optional server-only `DATABASE_POOL_MAX` accepts an integer from 1 to 4. Reconfiguring this value requires a deployment; it does not alter the hosted database or pooler. Use a dedicated login with permission to assume authenticated and no administrative privileges for deployments. Only the database helper creates a client. Every profile operation runs in a transaction with SET LOCAL ROLE authenticated and a transaction-local subject derived from the verified Auth user. Neither value persists when the connection returns to the pool. The current policies depend on auth.uid() only. Review this mapping before introducing policies based on additional claims.

Run `npm run db:check` against a configured database. It checks two random subjects, the active role, row security and profile reads without writing records. The SQL policy tests run separately on a disposable local Supabase stack.

## Identity and onboarding

Supabase Auth owns credentials and email. An account starts with no profile. The first successful `PUT /api/v1/me` creates the profile, which marks onboarding complete. Subsequent requests upsert that row by the verified user ID.

| Column on public.profiles | Invariant                                                          |
| ------------------------- | ------------------------------------------------------------------ |
| id                        | UUID primary key referencing auth.users.id with cascading deletion |
| username                  | Unique, 3–24 lowercase ASCII letters, digits or underscores        |
| display_name              | 1–60 characters, at least one non-whitespace character             |
| bio                       | Up to 240 characters, defaults to empty                            |
| created_at, updated_at    | Database-managed timestamps with time zone                         |

The primary key indexes the owner lookup and foreign key. The unique index on username arbitrates concurrent claims. Only a verified unique username constraint during a profile save returns `username_taken` (HTTP 409). Other unique conflicts return a generic HTTP 409, not a false username warning. RLS restricts reads, inserts and updates to the owner, including after updates. Clients cannot delete profiles or write timestamps. Keep anonymous sign-ins disabled.

## Private storage

The migration provisions the private `avatars` bucket. Each authenticated account can manage only `<auth UUID>/avatar`, up to 2 MiB, with JPEG, PNG or WebP content type. The header can read only the authenticated viewer’s existing avatar through the private, no-store `GET /api/v1/me/avatar` route, with initials as fallback. No upload UI ships in this phase. Before exposing uploads, validate file contents and strip metadata. Use the Storage API for object operations and remove uploaded files before deleting an account.

## Verification and rollout

With Docker running, run `npx supabase start` from the repository root, then `npx supabase test db`. The transactional tests simulate two JWT subjects and anonymous access. Check email confirmations at http://localhost:54324 and sign in at http://localhost:3000/login.

For a new hosted project, review and apply the migration through a trusted deployment account. Ensure the Data API exposes public, keep private unexposed and review existing Storage policies for broader grants. Configure email sign-up and confirmation, minimum password length 8, refresh rotation, SMTP and the deployed HTTPS login URL in Auth settings. Local configuration does not update hosted settings. Test signup, confirmation, login, profile creation and edits with two separate accounts before release. Use forward migrations for corrections and back up existing data before schema changes.

## Phase 2

The catalog_titles primary key is a generated UUID. catalog_identifiers maps (provider, kind, external_id) to that UUID. Movie and TV IDs can overlap. Artist, album and track kinds are reserved. The server login needs access to private.import_titles, both tables and their policies. Keep these privileges away from browser roles. Imports acquire transaction-scoped locks in key order. Detail credits survive subsequent list refreshes.

Library entries key on owner and title. A restricted trigger applies rating deltas to the title sum and count. A generated average stays null until rated. Diary entries support repeat views. A composite owner and collection foreign key enforces membership isolation. Ownership RLS and cascading deletion protect all four member tables. SQL migrations own these tables, queried through parameterized Prisma SQL. Run the disposable local tests with npx supabase test db and npm run db:check. The latter skips its write fixture on remote databases.

## Pending Phase 2 migration 20261222190000

Approval is required before hosted deployment. The migration adds restrictive profile-existence policies alongside the owner policies on library_entries, diary, collections and collection_items. Authenticated inserts are limited to the owner, relevant foreign keys and user-editable fields. Generated IDs and timestamps remain server-owned. Library updates allow rating, review, spoiler, favourite and watchlist only. Collection updates allow name only. The library_touch trigger assigns statement time. Owner deletes and the collection ownership foreign key remain in place. Direct authenticated writes remain possible within those grants and RLS, including through PostgREST.

The existing half-star and length checks remain. New meaningful_review, meaningful_name and watch_date_range constraints reject blank reviews, spoilers without reviews, blank or oversized names and dates outside years 1 through 9999. They start NOT VALID so existing rows are preserved. The diary_date trigger rejects dates after tomorrow UTC. Audit existing rows before rollout, including future dates and whitespace. Resolve exceptions with owner approval before validating constraints separately. Uncorrected rows can fail later updates.

catalog_titles gains non-null genre_refs and director_refs JSONB arrays defaulting to empty. The invoker import function accepts optional genreRefs and directorRefs, retaining previous references on sparse responses. Existing identifiers, display arrays and aggregates are retained. No historical rewrite is scheduled. Coordinate the application release with the grants change. Old writers specify updated_at and will fail after revocation. New writers rely on the trigger for recency ordering. Drain old workers during cutover.

### Proposed least-privilege deployment

The current server uses one pool for both operations. SET LOCAL ROLE authenticated limits viewer queries but does not constrain the original login. No login grants are changed by this migration. In a separate approved rollout, use two non-owner, non-superuser, NOBYPASSRLS logins with separate pools. Grant the app login NOINHERIT with permission to SET ROLE authenticated only, database CONNECT and no direct member privileges. Keep claim assignment transaction-local. Do not grant importer membership.

Grant the importer CONNECT, USAGE on public and private, EXECUTE on private.import_titles(text,jsonb), SELECT on both catalogue tables, INSERT on the identifier mapping and INSERT/UPDATE on metadata columns only (kind on insert, title, overview, poster, backdrop, date, genres, directors, cast and both reference arrays). Add corresponding importer-only SELECT and INSERT policies and a title UPDATE policy. No member, aggregate, DELETE, DDL or role-switch rights. Keep the aggregate trigger owned by a trusted migration role. Check effective privileges including PUBLIC and inherited grants before switching pools. Restrict direct Data API exposure separately if API-only writes become a requirement. Test both logins on a disposable clone before rotating any hosted credential.

## Connection budget before scaling

The application pool is **per warm server process**, not a global cap. It reuses a single Prisma client per process and retires a stale client if development reloads Prisma or the connection configuration changes. Pool acquisition times out after 8 seconds; idle clients are eligible for retirement after 30 seconds. The viewer transaction retains its separate 10-second maximum wait and duration; no upstream provider request should hold a viewer transaction open.

1. For serverless application traffic, use the approved Supabase transaction pooler where supported. Keep direct or session-compatible connections for migration, backup and administrative workflows. Verify SSL and transaction-local role/subject behavior, including repeat requests from different subjects on the same pool. Treat the pooler's client limit and its PostgreSQL backend pool size as separate limits.
2. Budget connections using actual hosted limits, reserve headroom for platform services, admin tasks and backup, and divide the remaining backend capacity among all apps/regions/logins. For example, with 60 backend slots and a reserve of 12, a _direct_ connection budget of 48 would permit at most 12 warm processes using a four-connection pool (or 24 using two). These are theoretical upper bounds assuming no other traffic; a transaction pooler multiplexes client sessions, so use its own measured limits rather than assuming one client equals one backend.
3. Start Preview or a disposable staging clone with the proposed max (2 is a conservative starting point when many warm instances are expected). Exercise authenticated profile/library/feed/taste writes from separate accounts, including concurrent requests and catalogue import. Observe application p95 latency, pool timeout/503 frequency, pooler client and backend occupancy, and `pg_stat_activity` grouped by role/state. Verify no identity or role persists across transactions. Test both cold and warm processes. Raise or lower the limit only with measured evidence and enough reserve; avoid automatic stress against live external providers.
4. Once least-privilege app/importer logins are separately approved and tested on a disposable restore, allocate their pool budgets together rather than giving each a full independent connection allowance. Keep the current hosted configuration unchanged until the pooler/role and backup rollout is reviewed. Never print connection URLs, passwords, auth secrets or raw SQL diagnostics in logs or QA reports.
