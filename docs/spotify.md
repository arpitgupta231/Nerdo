# Private Spotify preview

My profile → Private Spotify opens `/spotify`. It is disabled outside local development, without a client ID, or on a mismatched host. A completed Nerdo profile is required. The login return path allows the page only, never the callback.

## Local setup after account-owner approval

Use a separate local checkout with its own Next build directory and authorized local Supabase configuration. Leave port 3000 and existing environment files alone. Review the app and allowed account privately in Spotify for Developers. The app needs Web API access and the exact redirect `http://127.0.0.1:45733/spotify/local`. Use the numeric loopback address throughout. No client secret is needed.

In a fresh PowerShell session in that checkout run

```powershell
$env:SPOTIFY_CLIENT_ID = Read-Host 'Spotify client ID'
$env:APP_ORIGIN = 'http://127.0.0.1:45733'
npm run dev -- --hostname 127.0.0.1 --port 45733
```

Sign in to Nerdo at http://127.0.0.1:45733/login. Choose Connect Spotify and review permission to read recently played tracks (`user-read-recently-played` only). Approve only for an authorized test account. Choose Load recent plays to request up to ten tracks. Do not forward ports or share callback URLs, traces or logs. Close the dedicated process and shell after testing. The original loopback port 3000 remains supported when free with its own matching redirect and origin.

## Data boundaries

Same-origin forms post connect, recent and disconnect to `/spotify/local`. GET handles the authorization code callback. PKCE and state bind to the initiating Nerdo member and login session for ten minutes. The process holds at most 128 sessions. It discards refresh tokens, limits access to an hour, and removes access on expiry, disconnect, provider rejection or restart. No playlist changes, playback, history database, analytics, derived profiles or publishing. The browser receives track names, artists and Spotify IDs for links only. Disconnect clears this session. [Remove Nerdo from Spotify apps](https://www.spotify.com/account/apps/) to revoke the grant at Spotify.

See the [Personal developer policy](https://developer.spotify.com/personal/documentation/policy), [Recently Played endpoint](https://developer.spotify.com/personal/documentation/web-api/reference/get-recently-played) and [December changes](https://developer.spotify.com/business/documentation/web-api/references/changes/december-2026). The black Spotify logo is from the [official media kit](https://newsroom.spotify.com/media-kit/logo-and-brand-assets/) for provider attribution only.
