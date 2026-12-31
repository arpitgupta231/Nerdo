# Last.fm Discover chart integration

The experimental Discover page uses two independent server routes:
`GET /api/v1/discover/charts/artists` and
`GET /api/v1/discover/charts/tracks`. They have no caller-selected query
parameters. Provider order is preserved; each returns at most ten entries with
rank, title/name, track artist name when applicable and a direct Last.fm link.
No listening-account integration, counts, artwork, audio, preview URL, MusicBrainz
identity lookup or fuzzy mapping is included.

## Before enabling

The [official artist chart](https://www.last.fm/api/show/chart.getTopArtists)
and [track chart](https://www.last.fm/api/show/chart.getTopTracks) require a
developer API key, but not a user session. The
[official API introduction](https://www.last.fm/api/intro) calls for identifiable
User-Agent and reasonable request volume; commercial or research use requires
prior contact. The API-specific terms page at
[Last.fm's API Terms of Service](https://www.last.fm/api/tos) could not be accessed
during implementation. The app must not assume a redistribution or caching
licence, even for noncommercial use.

An administrator must obtain an authorized developer API key and review the
applicable terms, including permitted public display, attribution, direct
links and the 15-minute chart metadata cache. If terms require additional
attribution or a different retention period, adjust the code and tests before
enabling. If the use is commercial or for research, obtain provider permission
first. The experimental deployment remains disabled by default.

Set these **server-only**, branch-scoped Preview variables after review (never
commit secrets):

- `LASTFM_API_KEY`: authorized developer API key.
- `NERDO_LASTFM_CHARTS_USAGE_REVIEWED=true`: explicit confirmation that the
  intended usage, attribution and cache policy have been reviewed and permitted.
- `NERDO_LASTFM_CHARTS_ENABLED=true`: operational switch.

Missing/disabled values yield `available: false` without an upstream request
or reading chart cache content. Never use a third party's key. Do not enable
Production or broaden Preview access as part of this experiment.

## Reliability

Both calls use a fixed HTTPS API endpoint, an identifiable User-Agent, no
redirects, an eight-second deadline, bounded response size and strict
normalization. Provider HTTP and JSON errors, invalid payloads, and unsafe
links fail closed. Rate-limit responses honor Retry-After and trigger a
cooldown; no automatic retry loops. Only validated metadata is cached for
15 minutes. Configured Redis uses fixed environment-specific keys with
owner-fenced leases and coalesces concurrent fills. Generic outage sentinels
prevent repeated provider failures without storing the upstream error body.
A deliberately unconfigured Preview or local instance may use a bounded
two-slot in-process cache, which is not a distributed quota. Production or
known shared-cache configuration fails closed if Redis is absent or fails.

The shelves load separately and have their own loading, disabled, and retry
states. If disabled or unavailable, do not fabricate trends. Last.fm chart
links always point directly to Last.fm because no exact iTunes identity has
been verified.
