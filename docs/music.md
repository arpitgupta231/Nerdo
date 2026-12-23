# Music catalogue

GET /api/v1/music/catalog?kind=artist&q=Radiohead or use kind=release-group for albums and other release groups. Search accepts 2-100 trimmed characters and limit 1-20 (default 10). Replace q and limit with id (MBID) for details. Use (provider, kind, id) as identity. Details may return a canonical replacement ID. Results are data.items or data.item.

One local server process shares one MusicBrainz request per second across searches and details, coalesces identical requests and caches up to 128 successful responses for five minutes. Use a shared limiter before running multiple workers. Each attempt times out after 12 seconds. Transport failures and HTTP 502/504 without Retry-After get one retry after 1.1 seconds. Invalid input returns 400, missing details 404, malformed responses 502 and busy or unavailable service 503. Back off before retrying.

Discover includes Artists and Albums (MusicBrainz release groups). A busy 503 with a short Retry-After (1-5 seconds) also allows one retry after the specified delay. Run the opt-in live route check in PowerShell with `$env:MUSICBRAINZ_LIVE=1; npm test -- tests/music-live.test.ts`.

## Expanded results

Artist details stay in Discover and use MusicBrainz name, type, country and disambiguation when present. Album searches still return summaries only. Opening one row requests its [release group](https://musicbrainz.org/doc/MusicBrainz_API) with artist credits and releases. The title, artist credit, primary type and first release date describe the group.

The optional data.item.edition represents one valid release from the returned list, which may be incomplete. Prefer Official status, then the earliest supplied date in ISO string order (undated last, a year alone sorts before specific dates in that year), then ascending release MBID. This is not a claim about the first pressing. One release lookup requests recordings and artist credits. The panel uses edition title, status, date and country, medium position and format, and each track's printed number, title and durationMs. Recording title and duration fill missing track fields. Other edition tracklists can differ.

Both lookups hold one shared request slot and respect the one-second spacing. Identical concurrent expansions share the same work. Empty media indicates no tracks. A temporary release failure sets tracklistUnavailable, keeps the group visible, and skips caching that partial result so Retry details can fetch again. No playback or listening data is requested.

The browser loads a lazy HTTPS [Cover Art Archive front thumbnail](https://musicbrainz.org/doc/Cover_Art_Archive/API) directly using the validated edition MBID, then tries a separately labeled release-group thumbnail on failure. No referrer is sent. The archive can redirect to Internet Archive. No image is proxied or stored by Nerdo. Artwork is not CC0 and may be copyrighted. This local preview makes no public release or rights-clearance decision.
