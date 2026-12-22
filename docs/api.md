# REST API v1

The [OpenAPI contract](../public/openapi.json) is served at `/openapi.json`. Resolve its server path against the deployed Nerdo origin. Keep compatible changes under `/api/v1` and introduce a new version for breaking changes.

## Sessions

Web clients send same-origin requests and retain the full cookie jar. Session cookies are HTTP-only, SameSite=Lax and secure in production. Route handlers persist token changes during API calls. The Next.js proxy persists refreshes for server-rendered account pages. Each protected operation verifies the user with Supabase Auth. No endpoint accepts a caller-supplied profile owner.

| Method | Path relative to /api/v1 | Behavior                                                                                          |
| ------ | ------------------------ | ------------------------------------------------------------------------------------------------- |
| POST   | /auth/signup             | Send email and password. If `authenticated` is false, check email and sign in after confirmation. |
| POST   | /auth/login              | Send email and password to start a browser session.                                               |
| POST   | /auth/logout             | No body. Ends the current browser session.                                                        |
| POST   | /auth/google             | Same-origin browser only. No body. Retain the PKCE cookie and navigate to `data.url`.             |
| GET    | /me                      | Returns the verified ID, email and profile. A null profile means onboarding is pending.           |
| PUT    | /me                      | Creates or replaces the signed-in user's profile. Send all three writable fields.                 |

Use the Supabase Flutter SDK with the project's publishable key for mobile registration, confirmation, sign-in, token refresh and logout. Pass the current access token as `Authorization: Bearer <access_token>` on both /me operations. Explicit authorization takes precedence over cookies, including when the header is invalid. The web authentication routes manage cookies only. No refresh token belongs in a Nerdo JSON payload.

Google redirects to Supabase, which returns to the browser route `GET /auth/callback`. The server exchanges the authorization code for a cookie session. It redirects to /profile on success or /login with a generic failure flag. Return destinations are fixed. Native clients should use Supabase SDK OAuth and the same bearer flow as email users.

## Requests and responses

Use `Content-Type: application/json` for request bodies. The limit is 16 KiB. Unknown properties are rejected. Registration requires at least eight characters and at most 72 UTF-8 bytes. Profile names and bios are trimmed. Send an empty string to clear a bio.

Example PUT request to `/api/v1/me`

```json
{
  "username": "reader",
  "display_name": "Reader",
  "bio": "Movie nights on Fridays"
}
```

Successful operations return HTTP 200 with a `data` envelope. Email signup, login and logout return a single `authenticated` boolean inside `data`. A successful PUT returns the profile fields and the verified owner ID. Responses disable caching.

Example HTTP 409 response

```json
{ "error": { "code": "username_taken", "message": "That username is taken." } }
```

Branch on status and error code. Messages are for display and can change. Recover from a 401 on /me by refreshing the session once or signing in again. A 403 indicates a refused write, a 409 requires choosing another username, and a 429 calls for backoff. Correct invalid input (400), oversized requests (413) or unsupported media types (415) before retrying. Unexpected failures (500) and unavailable configuration or authentication (503) omit provider details.

## Contract checks

Run `npm test` to validate the OpenAPI document and exercise request handling. The bearer tests replace the network transport and exercise the Supabase SDK without credentials. Before release, sign up two users against a configured project, verify email confirmation, refresh each session, check profile isolation, exercise duplicate usernames and verify logout. Test real bearer tokens independently of browser cookies.

## Phase 2 endpoints

See [public catalogue](catalog-api.md), [private library](library-api.md) and [taste profile](taste.md). All use the same data and error envelopes.

## Session errors and browser destinations

Protected requests return 401 for missing, malformed or expired credentials. Throttling returns 429 and transport failures or temporary authentication outages return 503. Keep the session on transient errors and retry with backoff. Only a 403 with code `onboarding_required` should start onboarding.

Browser login, signup and onboarding accept an optional relative `returnTo` limited to catalogue, title, library, taste and profile edit pages with recognized query keys. Google initiation stores this destination for ten minutes in an HTTP-only cookie and consumes it once at the fixed callback. The profile route rechecks membership before redirecting. External, ambiguous and auth-loop destinations fall back to the standard profile flow.
