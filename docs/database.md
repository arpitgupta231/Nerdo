# Database

## Prisma and Supabase

Supabase SQL migrations own the schema, foreign keys, grants, triggers and policies. Never run Prisma Migrate or Prisma db push against this database. After a migration, inspect the relevant columns with `npx prisma db pull --schemas public,auth --print`. Keep only the profile model in prisma/schema.prisma. The Auth foreign key stays in SQL. Run `npm run db:generate` and `npx prisma validate`. npm ci generates the client automatically.

Prisma uses the pg adapter with up to four connections per server process. Use a dedicated login with permission to assume authenticated and no administrative privileges for deployments. Only the database helper creates a client. Every profile operation runs in a transaction with SET LOCAL ROLE authenticated and a transaction-local subject derived from the verified Auth user. Neither value persists when the connection returns to the pool. The current policies depend on auth.uid() only. Review this mapping before introducing policies based on additional claims.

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

The primary key indexes the owner lookup and foreign key. The unique index on username arbitrates concurrent claims. A conflict reveals that a handle is taken. RLS restricts reads, inserts and updates to the owner, including after updates. Clients cannot delete profiles or write timestamps. Keep anonymous sign-ins disabled.

## Private storage

The migration provisions the private `avatars` bucket. Each authenticated account can manage only `<auth UUID>/avatar`, up to 2 MiB, with JPEG, PNG or WebP content type. No upload UI ships in this phase. Before exposing uploads, validate file contents and strip metadata. Use the Storage API for object operations and remove uploaded files before deleting an account.

## Verification and rollout

With Docker running, run `npx supabase start` from the repository root, then `npx supabase test db`. The transactional tests simulate two JWT subjects and anonymous access. Check email confirmations at http://localhost:54324 and sign in at http://localhost:3000/login.

For a new hosted project, review and apply the migration through a trusted deployment account. Ensure the Data API exposes public, keep private unexposed and review existing Storage policies for broader grants. Configure email sign-up and confirmation, minimum password length 8, refresh rotation, SMTP and the deployed HTTPS login URL in Auth settings. Local configuration does not update hosted settings. Test signup, confirmation, login, profile creation and edits with two separate accounts before release. Use forward migrations for corrections and back up existing data before schema changes.

## Phase 2

The catalog_titles primary key is a generated UUID. catalog_identifiers maps (provider, kind, external_id) to that UUID. Movie and TV IDs can overlap. Artist, album and track kinds are reserved. The server login needs access to private.import_titles, both tables and their policies. Keep these privileges away from browser roles. Imports acquire transaction-scoped locks in key order. Detail credits survive subsequent list refreshes.

Library entries key on owner and title. A restricted trigger applies rating deltas to the title sum and count. A generated average stays null until rated. Diary entries support repeat views. A composite owner and collection foreign key enforces membership isolation. Ownership RLS and cascading deletion protect all four member tables. SQL migrations own these tables, queried through parameterized Prisma SQL. Run the disposable local tests with npx supabase test db and npm run db:check. The latter skips its write fixture on remote databases.
