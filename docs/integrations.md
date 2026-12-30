# Provider setup

## Supabase

Use a separate project per environment. For a hosted project run `npx supabase login`, then `npx supabase link --project-ref <ref>`. Confirm the target, review `npx supabase db push --dry-run` and apply with `npx supabase db push`. Follow [database rollout](database.md) for Auth and Storage settings. Set Site URL to the exact HTTPS /login URL. Confirmation verifies the address. The user then signs in manually.

Configure SUPABASE_URL with the project origin and SUPABASE_PUBLISHABLE_KEY with the publishable key. These server runtime variables are validated on use. HTTP is allowed only on loopback. No privileged runtime key is required. Native clients can use the same project URL and publishable key.

### PostgreSQL connection

Vercel Preview and Production builds include the [public Supabase Root 2021 CA](https://supabase-downloads.s3-ap-southeast-1.amazonaws.com/prod/ssl/prod-ca-2021.crt) in the server functions. After verifying the target database and certificate, set the hosted session pooler URI query to `?sslmode=verify-full&sslrootcert=certs/prod-ca-2021.crt`. The exact URI parameter opts into the bundled public root CA for the Supabase shared pooler. Nerdo supplies the certificate in memory to the server-only PostgreSQL driver with certificate and hostname verification enabled; it does not depend on the deployment filesystem path. Other connection configurations retain their existing behavior. Preserve separate staging and production credentials. Do not relax certificate or hostname verification. Before April 26, 2031, verify the replacement against the Supabase dashboard and update the certificate and fingerprint test.

Set DATABASE_URL to the same project's PostgreSQL URI. Use the session pooler on port 5432 when direct IPv6 is unavailable. Percent-encode the password. Hosted connections require `sslmode=verify-full`. Add `sslrootcert=/path/to/ca.crt` as a query parameter when the certificate requires the Supabase root CA. Obtain the CA from the project's database settings and ensure the server can read it. DIRECT_URL can retain the original direct address for reference and is unused at runtime. Never expose either URI to client code. Restart Next.js after changing connection settings.

## Google sign-in

1. Configure the consent screen and create a Web application OAuth client in Google Cloud. Allow the app origin (locally `http://localhost:3000`) and set the authorized redirect URI to `https://<project-ref>.supabase.co/auth/v1/callback`. Add test users when required by the Google audience settings.
2. In Supabase Auth URL Configuration, allow the exact app return URL `http://localhost:3000/auth/callback`. For deployment, allow the HTTPS equivalent and set APP_ORIGIN to the deployed origin without a path. Local development defaults to localhost on port 3000.
3. Store GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in the ignored .env.local for setup. Only Supabase Auth needs the Google secret. The Next.js application never reads it. With an authenticated Supabase CLI, preview only the provider settings using `node --env-file=.env.local node_modules/supabase/dist/supabase.js config diff --workdir supabase/google --remote=<project-ref>`. Verify the destination and changes, then replace `diff` with `push` and confirm interactively. Avoid pushing the full local stack config. Remove the Google credentials from the application environment after configuration and retain them in a secure credential manager.
4. Open /login or /signup from the configured origin. The Google button appears when the hosted settings report Google enabled. Complete consent in the same browser. A new account goes through onboarding, while an existing profile opens directly. Check cancellation, logout and repeat sign-in.

## Optional Upstash Redis

The [public music cache](music-cache.md) uses server-only `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`. Leave both unset for direct catalogue access. Review provider terms, isolation and command costs before enabling this in any environment.

## TMDB

Set TMDB_ACCESS_TOKEN to a server-only API Read Access Token. The previous TMDB_READ_ACCESS_TOKEN name is accepted as a fallback. The v3 client refuses redirects, times out after five seconds and validates responses with Zod. See [catalogue requests and limits](catalog-api.md).

The credits footer uses the [official logo](https://www.themoviedb.org/about/logos-attribution) and required notice. Check [licensing](https://developer.themoviedb.org/docs/faq) and permitted storage before commercial rollout. The browser loads images from image.tmdb.org. Only metadata and image URLs are persisted.
