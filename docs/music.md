# Music catalogue

GET /api/v1/music/catalog?kind=artist&q=Radiohead or use kind=release-group for albums and other release groups. Search accepts 2�100 trimmed characters and limit 1�20 (default 10). Replace q and limit with id (MBID) for details. Use (provider, kind, id) as identity. Details may return a canonical replacement ID. Results are data.items or data.item.

One local server process shares one MusicBrainz request per second across searches and details, coalesces identical requests and caches up to 128 successful responses for five minutes. Use a shared limiter before running multiple workers. No retries. Invalid input returns 400, missing details 404, malformed responses 502 and busy or unavailable service 503. Back off before retrying.
