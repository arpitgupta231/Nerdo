# Music catalogue

## Discover sources

Discover’s Artists and Albums tabs search the US store. Existing Discover links still use `kind=artist` and `kind=release-group`. Music search uses iTunes only, with no provider selector. New post tags use exact iTunes IDs verified by lookup; legacy MusicBrainz UUID references remain readable, never guessed or converted. A result opens `/catalog/music/itunes/{artist|album}/{decimal-id}`. Optional `q` and `from` rebuild the Discover link when browsing between pages. Artist and album links do not prefetch details.

GET `/api/v1/music/itunes?kind=artist&q=Frank+Ocean` or `?kind=album&q=Blonde` returns `data.items`. The query accepts 2–100 trimmed characters and an optional unpadded limit of 1–20 (default 10). Use `?kind=artist&id=442122051` or `?kind=album&id=1146195596` for `data.item`. IDs are positive, unpadded decimal strings within JavaScript’s safe integer range. Unknown, duplicate and mixed parameters return 400.

Search ranks up to 20 artist or 50 album candidates before applying the requested result limit. Exact artist names and title plus artist matches in either order take priority. At comparable relevance albums precede singles. Store order breaks ties. When the album is missing, one unambiguous whole artist credit in the query can trigger one additional paced discography lookup. This needs an Apple artist ID from search and a matching lookup parent. Overlapping collection IDs are deduplicated and an unavailable lookup leaves the original search usable. Artist lookup selects releases with the same artist ID from up to 25 results, which can include singles, EPs and multiple editions. Album lookup keeps up to 200 songs with matching collection IDs, ordered by disc and track. The count can include entries omitted from the song list. No biographies, portraits, descriptions, artwork, previews or playback are supplied by this integration. Detail links go to a matching US Apple Music page when validated.

Discover shows store IDs next to duplicate names. After a detail renders, the browser can fill the missing description from [one exact Wikidata match](qa/unified-catalogue.md#optional-description). The search results, discography and tracklist never trigger these lookups for their rows.

The [optional server cache](music-cache.md) covers mapped public results for both music sources. Each iTunes process allows one active upstream call, spaces starts by 3.5 seconds, refuses redirects, times out after 12 seconds and never retries automatically. A busy slot returns 429. A provider 403, 429 or Retry-After pauses calls for at least one minute and honors longer waits. An empty lookup returns 404, an invalid response 502 and an outage 503. See [sample results and adoption limits](qa/itunes.md).

### Album ratings

Authenticated members can rate or favourite an exact US store edition. Existing stored MusicBrainz groups and previously verified aliases keep their ratings, favourites and UUIDs. A new rating verifies the native iTunes ID and never guesses a MusicBrainz match. Historical album pages read stored labels and exact aliases only; no live MusicBrainz request is needed. Legacy new tags and unregistered ratings return 410.

### Artwork and descriptions

Artwork remains disabled unless a separately reviewed lawful display context is available: Apple's search artwork requires a promotional page and adjacent approved store badge, and Cover Art Archive is not an artwork license. The candidate does not request CAA data. Existing Wikidata exact-ID lookup supplies attributable short facts; a verified Wikipedia article link can appear if no description is available. Genius’s optional official artist-link adapter stays disabled until access and rights are verified; no other chart provider account is required. No scraping.

## Discover trends

Discover presents independent weekly TMDB movie/TV shelves and the official [Apple Marketing Tools](https://performance-partners.apple.com/tools) India top albums and most-played songs RSS feeds. Apple supplies each chart rank. An album row opens its exact Nerdo album with a separate India Apple source link. Native catalogue details remain US iTunes lookups by the same exact ID; if a title is unavailable in that store, the source link remains available and no alternative edition is guessed. Song rows link to the exact Apple track (the URL uses an album ID path with an `i` song ID query). No Apple audio, promotional previews or artwork are used. Each chart has a fixed 15-minute cache identity and bounded local fallback. A chart outage does not block music search or other shelves. Artist trends are deferred; the Artists tab remains searchable. The first-party Trending on Nerdo shelf is an empty state until there are enough ratings; no trends are fabricated and no new database query/schema is introduced.
