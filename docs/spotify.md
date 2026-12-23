# Local Spotify preview

Use a dedicated local development process only. In your own Spotify developer app, enable Web API and save the exact redirect URI `http://127.0.0.1:3000/spotify/local`. Use an account already allowed by Spotify. No client secret is needed. Leave existing servers alone. When port 3000 is free, in a fresh PowerShell session at the project root run

```powershell
$env:SPOTIFY_CLIENT_ID = Read-Host 'Spotify client ID'
$env:APP_ORIGIN = 'http://127.0.0.1:3000'
npm run dev -- --hostname 127.0.0.1 --port 3000
```

With existing Supabase settings, sign in at http://127.0.0.1:3000/login with an existing member account. Open http://127.0.0.1:3000/spotify, connect, approve user-read-recently-played and load recent plays. Use the same browser and IP throughout. Never forward the port or share callback URLs, traces or logs.

The local form posts connect, recent or disconnect to /spotify/local via the action query parameter. GET handles only the OAuth callback. State and PKCE expire after ten minutes. The process keeps at most 128 pending or connected sessions, drops expired entries on access and never persists refresh tokens or plays. Disconnect clears local access. Remove the app in Spotify account settings to revoke consent. Restarting the process loses connections.
