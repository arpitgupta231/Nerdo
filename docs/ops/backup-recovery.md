# Nerdo backup and recovery runbook

**Status:** operational plan, not a configured backup service. The previous production migration rehearsal restored 45 tables and preserved 577 existing rows in an isolated restore target. That is historical evidence, not proof that current production has a recoverable daily backup. No recurring export, off-site retention or new restoration is verified by this document.

Supabase's [Free plan backup guidance](https://supabase.com/kb/faqs/platform/free-plan-backups) states that automatic backups are not included. Until the plan or operating procedure changes, schedule and verify a logical export yourself. See the [CLI backup and restore guide](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore) and [backup limitations](https://supabase.com/docs/guides/platform/backups).

## Proposed service objectives

- Recovery point objective (RPO): no more than 24 hours of database changes lost. Export daily and before a migration or production cutover. This objective is not met until daily completion is verified.
- Recovery time objective (RTO): aim for four hours to restore a working, protected app against a replacement database. This is a target, not a measured guarantee.
- Retention proposal: seven daily and four weekly encrypted exports, then expire them according to the approved data-retention policy. Keep the most recent verified pre-release recovery point until the release is signed off.
- Operator: the project owner or a named authorized maintainer. Reviewer: a second maintainer if available. If no operator can perform daily backups, do not promise the RPO.

## 1. Preflight before reading production data

1. Obtain explicit owner authorization for a read-only export of the production project and its identified Storage objects to a named owner-controlled destination. This authorization does not authorize a production schema change, a restore, a paid plan or a transfer to a third party.
2. Verify the production project in the dashboard, record its project reference, region, Postgres major version, migration history and plan. Confirm the project is **not** staging and the application is protected. Never rely on the CLI's current linked project.
3. Prepare an encrypted, access-controlled directory outside the Git checkout, with sufficient space and no public sharing, unapproved cloud sync or CI artifact upload. Use a trusted single-user workstation, and keep the encryption recovery material separate from backups. Do not export a database to a general agent workspace, chat attachment or repository.
4. Keep production distinct from Preview. For the initial export, hold the protected release closed and stop authorized write activity during the dump. Multiple logical dump commands do not establish a single shared data snapshot if writes or migrations are happening. Once real users are admitted, start with a planned write-free window or separately validate a consistent snapshot strategy rather than claiming that independent dumps are atomic.
5. Confirm Docker is installed, the Supabase CLI supports `db dump --remote`, and have the Postgres client for the project's major version. Use a verified session/direct connection and TLS certificate per the dashboard; never disable TLS verification. Check that the backup account can read the intended schemas. Avoid commands that modify a hosted target.

## 2. Export on the approved trusted workstation

For the database portion, follow the official [CLI migration guide](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore). The current CLI recipe uses separate roles, schema and data dumps; the data-only dump includes platform data needed for a supported restore. These files can contain personal data, password hashes, tokens and private records, even when values do not appear in logs.

Example Bash commands to run **only after approval**, in a newly created folder on the authorized encrypted volume. Use a protected secret-manager injection for the connection URI (or silent local input); do not print it. A CLI connection argument can be visible to other local processes, so run the documented method only on a trusted single-user system. Review the CLI's version-specific options against the official guide before execution.

```bash
set -euo pipefail
set +x
umask 077

# First cd to the new approved encrypted backup directory, outside Git.
for name in roles.sql schema.sql data.sql history_schema.sql history_data.sql SHA256SUMS; do
  test ! -e "$name"
done
read -rsp "Verified production backup connection URI: " NERDO_BACKUP_URL
printf '\n'
trap 'unset NERDO_BACKUP_URL' EXIT

supabase db dump --remote="$NERDO_BACKUP_URL" --file roles.sql --role-only
supabase db dump --remote="$NERDO_BACKUP_URL" --file schema.sql
supabase db dump --remote="$NERDO_BACKUP_URL" --file data.sql --data-only --use-copy \
  -x storage.buckets_vectors -x storage.vector_indexes
supabase db dump --remote="$NERDO_BACKUP_URL" --file history_schema.sql \
  --schema supabase_migrations
supabase db dump --remote="$NERDO_BACKUP_URL" --file history_data.sql \
  --data-only --use-copy --schema supabase_migrations
unset NERDO_BACKUP_URL

# Verify expected files exist; checksums contain file names, not contents.
for name in roles.sql schema.sql data.sql history_schema.sql history_data.sql; do
  test -s "$name"
done
sha256sum roles.sql schema.sql data.sql history_schema.sql history_data.sql > SHA256SUMS
sha256sum -c SHA256SUMS
```

Use `shasum -a 256` on systems without `sha256sum`. Stop on any error; do not label a partial export a backup. Review migration history separately, including managed-schema modifications: the standard schema dump excludes Supabase-managed schemas. Retain the exact repository commit and reviewed migrations for reconstructing custom Auth/Storage grants, policies and triggers. A logical dump does not recover custom role passwords or external provider credentials.

### What the database export does not cover

- Database backups contain Storage metadata rather than actual files. Nerdo's private avatar bucket already exists, even though there is no upload UI. Ask the owner to authorize an inventory and, if there are objects, export them using approved Storage tooling into the same encrypted backup set. Preserve bucket/path, content type, length and SHA-256 per object inside the encrypted set. Record a verified empty inventory if no objects exist. Never make the private bucket public or create public links for recovery.
- Recreate the Auth redirect allowlists, email policy/SMTP, Google provider, bucket settings, database role passwords and network/TLS choices from a separately controlled configuration inventory. Record names, non-secret settings, project identities and permissions; keep secret values in the owner's approved credential manager.
- Save the Vercel deploy/commit IDs and environment **variable names and scopes**, never values, in the recovery record. Upstash holds rebuildable public catalogue cache/coordination data. The planned release transfers the existing free resource from Preview-only to Production-only after final Preview QA; do not share it between environments or treat cached data as authoritative. Recreate a resource only under a separately approved recovery plan.

Encrypt the complete set with an owner-approved tool and keep two encrypted copies in separate failure domains. Verify the copied encrypted archive's integrity, decryptability and checksums on a trusted machine. Do not retain plaintext outside the encrypted volume, or place plaintext/export contents in Git, CI artifacts, email or chat. Confirm retention and restricted access before recording the result as completed.

## 3. Restore rehearsal, not production rollback

- First replay every migration in the frozen release SHA (six in the audited baseline) into a disposable local Supabase stack with synthetic data. Validate the official roles/schema/data/history restore sequence in an isolated disposable database. Never run a destructive reset, restore, or cleanup against production or the shared staging project.
- For a realistic recovery test using actual encrypted production data, obtain separate read-and-restore authorization naming the isolated owner-controlled restore target and who may access it. Do not send test confirmation emails to actual restored users; disable outbound integrations before loading data. Do not restore production data to a public Preview or ordinary staging.
- Follow the provider's [backup and restore steps](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore), including the target privilege/default-privilege safeguards and separate handling of custom Auth/Storage alterations and migration history. Recreate the managed environment instead of blindly replaying a raw dump over an existing project. Use error-stopping restore commands and verify the exact target before execution.
- Verify checksums, all expected application tables/columns/constraints/indexes/policies, migration versions, role/grant matrix, row counts and rating aggregates. Check Auth/profile FK consistency, two-account private Library/diary/collection isolation, audience/block/Community/Matching behavior, and avatar policy plus Storage checksum reconciliation. Keep test evidence count-only, never include emails, profile content, password hashes or secret values.
- Measure elapsed restoration time, record failed assertions and confirm cleanup of the authorized disposable copy after review. A rehearsal using only synthetic data validates the procedure but does not prove the production export is restorable.
- Only mark the recovery point `verified` when a completed restore validates that backup's content. A successful archive or checksum is necessary but insufficient.

## 4. Failure action and records

If an export cannot complete, keep the last verified point, flag backup freshness as a release blocker and investigate missing space, TLS, permission errors or quota without exposing credentials. Do not silently retry with lower security or perform an automatic hosted restore. For production data loss, restrict access, preserve current state and obtain explicit approval for a recovery cutover. A new database will have a different origin/keys; review and separately approve Vercel/Supabase configuration changes before assigning the app to it.

Keep a private control record for each export: UTC start/end, approved project and destination, application SHA, migration IDs, database/client versions, encrypted archive checksum, database/Storage status, retention deadline, and restore result/elapsed time. Store no personal records or secrets in this log.

For a no-cost private beta, the smallest next step is the owner approving one read-only production export to an existing encrypted destination plus a separate isolated restore rehearsal. Confirm who will repeat it daily and where the two encrypted copies can be retained. No paid upgrade or off-site service should be provisioned without approval.
