# Provider setup

## Supabase

Use a separate project per environment. For a hosted project run `npx supabase login`, then `npx supabase link --project-ref <ref>`. Confirm the target, review `npx supabase db push --dry-run` and apply with `npx supabase db push`. Follow [database rollout](database.md) for Auth and Storage settings. Set Site URL to the exact HTTPS /login URL. Confirmation verifies the address. The user then signs in manually.

Configure SUPABASE_URL with the project origin and SUPABASE_PUBLISHABLE_KEY with the publishable key. These server runtime variables are validated on use. HTTP is allowed only on loopback. No privileged runtime key is required. Native clients can use the same project URL and publishable key.

### PostgreSQL connection

Set DATABASE_URL to the same project's PostgreSQL URI. Use the session pooler on port 5432 when direct IPv6 is unavailable. Percent-encode the password. Hosted connections require `sslmode=verify-full`. Add `sslrootcert=/path/to/ca.crt` as a query parameter when the certificate requires the Supabase root CA. Obtain the CA from the project's database settings and ensure the server can read it. DIRECT_URL can retain the original direct address for reference and is unused at runtime. Never expose either URI to client code. Restart Next.js after changing connection settings.

## TMDB

Provision an API Read Access Token in TMDB account settings. Set TMDB_READ_ACCESS_TOKEN only in server runtime secrets. The client confines bearer requests to the v3 API, refuses redirects, times out after five seconds and validates responses with Zod. The adapter exposes only image configuration. To verify credentials in a server-side integration test call readImageConfiguration and check for an HTTPS base URL. Unit tests use a substituted transport.

Before adding catalog features, confirm licensing, attribution, caching and rate limits. No catalog routes or UI are included.
