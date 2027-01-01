# REST API v1

The [OpenAPI contract](../public/openapi.json) is served at `/openapi.json`. Resolve its server path against the deployed Nerdo origin. Keep compatible changes under `/api/v1` and introduce a new version for breaking changes.

## Sessions

Authenticated `POST /api/v1/taste/sharing` accepts only `{"shared":true}` or `{"shared":false}` without query parameters and returns `{"data":{"shared":true}}` or the corresponding false value. The verified owner needs a completed profile. Enabling requires Feed membership and a supported portrait (403 otherwise). Disabling is idempotent and does not require a supported portrait. Reads on the member page use the [consented projection](taste.md) directly on the server. The owner-only Taste API is unchanged.

Web clients send same-origin requests and retain the full cookie jar. Session cookies are HTTP-only, SameSite=Lax and secure in production. Route handlers persist token changes during API calls. The Next.js proxy persists refreshes for server-rendered account pages. Each protected operation verifies the user with Supabase Auth. No endpoint accepts a caller-supplied profile owner.

| Method | Path relative to /api/v1 | Behavior                                                                                          |
| ------ | ------------------------ | ------------------------------------------------------------------------------------------------- |
| POST   | /auth/signup             | Send email and password. If `authenticated` is false, check email and sign in after confirmation. |
| POST   | /auth/login              | Send email and password to start a browser session.                                               |
| POST   | /auth/logout             | No body. Ends the current browser session.                                                        |
| POST   | /auth/google             | Same-origin browser only. No body. Retain the PKCE cookie and navigate to `data.url`.             |
| GET    | /me                      | Returns the verified ID, email and profile. A null profile means onboarding is pending.           |
| PUT    | /me                      | Creates or replaces the signed-in user's profile. Send all three writable fields.                 |
| GET    | /me/avatar               | Reads the verified user's own optional avatar; binary image, 404 if absent.                       |

Use the Supabase Flutter SDK with the project's publishable key for mobile registration, confirmation, sign-in, token refresh and logout. Pass the current access token as `Authorization: Bearer <access_token>` on protected v1 endpoints (`/me`, `/library`, `/taste`, `/feed`, `/people` and `/discovery`). Explicit authorization takes precedence over cookies, including when the header is invalid. The web authentication routes manage cookies only. No refresh token belongs in a Nerdo JSON payload.

Google redirects to Supabase, which returns to the browser route `GET /auth/callback`. The server exchanges the authorization code for a cookie session. It redirects to `/profile` (or a validated `returnTo` destination) on success, or `/login` with a generic failure flag. Native clients should use Supabase SDK OAuth and the same bearer flow as email users.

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

Successful operations return HTTP 200 with a `data` envelope. Email signup, login and logout return a single `authenticated` boolean inside `data`. A successful PUT returns the profile fields and the verified owner ID. Responses disable caching. The avatar GET is the exception to the JSON success envelope: it returns JPEG, PNG or WebP bytes, without a public URL. The client shows a fallback when the photo is unavailable.

Example HTTP 409 response

```json
{ "error": { "code": "username_taken", "message": "That username is taken." } }
```

Branch on status and error code. Messages are for display and can change. Recover from a 401 by refreshing the session once or signing in again. A 403 indicates a refused write, pending onboarding (`onboarding_required`) or missing feed opt-in (`participation_required`). A 404 reports `not_found`, a 409 indicates a conflict such as `username_taken` or `conflict`, and a 429 calls for backoff. Correct invalid input (400), oversized requests (413) or unsupported media types (415) before retrying. Unexpected failures (500), upstream format errors (`502 provider_error`) and unavailable configuration, auth or providers (503) omit sensitive details.

## Contract checks

Run `npm test` to validate the OpenAPI document and exercise request handling. The bearer tests replace the network transport and exercise the Supabase SDK without credentials. Before release, sign up two users against a configured project, verify email confirmation, refresh each session, check profile isolation, exercise duplicate usernames and verify logout. Test real bearer tokens independently of browser cookies.

## Endpoints for Phases 2 through 4

See [public catalogue](catalog-api.md), [private library](library-api.md), [taste profile](taste.md), [music discovery](music.md) (MusicBrainz `/music/catalog` and read-only `/music/itunes`), [member feed](expression.md) (`/feed`) and [communities and taste matches](discovery.md) (`/discovery`). All use the same data and error envelopes.

Discover member search uses `GET /api/v1/people?q=<handle>`. The signed-in viewer must have a completed profile. Non-participating viewers get `participating: false` and no people. Participating viewers receive up to 20 other participating members visible under the existing bidirectional block and directory policies. Only their ID, handle and existing follow/mutual relationship are returned. The query must contain 1–24 letters, numbers or underscores; an optional `@` prefix and uppercase letters are normalized. Blank queries are rejected. Follow changes still use `/feed` commands. The response is private and is not stored in shared catalogue caches.

## Session errors and browser destinations

Protected requests return 401 for missing, malformed or expired credentials. Throttling returns 429 and transport failures or temporary authentication outages return 503. Keep the session on transient errors and retry with backoff. Only a 403 with code `onboarding_required` should start onboarding.

Browser login, signup and onboarding accept an optional relative `returnTo` limited to catalogue, title, feed (with optional `kind`/`id`), library, taste, spotify and profile edit pages with recognized query keys. Google initiation stores this destination for ten minutes in an HTTP-only cookie and consumes it once at the fixed callback. The profile route rechecks membership before redirecting. External, ambiguous and auth-loop destinations fall back to the standard profile flow.

Related media posts use `GET /api/v1/related-posts?kind=title|album|artist&id=<UUID>`. It returns up to ten newest tagged posts visible to the current viewer under post audience, blocks, participation and community membership rules. Guests and members who have not completed onboarding receive an empty list. It never returns private Library reviews or guesses media identities.
