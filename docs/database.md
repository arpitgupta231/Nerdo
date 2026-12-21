# Phase 1 database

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
