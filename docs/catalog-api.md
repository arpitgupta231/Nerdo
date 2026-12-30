# Catalogue API

Anonymous and signed-in clients use the same two read endpoints. The API returns internal UUIDs for use in the diary and library. Never store provider IDs in client state as identity keys.

- GET `/api/v1/catalog?kind=movie&section=trending&page=1` returns `data.items`, `data.page` and `data.pages`. kind defaults to movie and also accepts tv. section defaults to trending. Other values are popular, upcoming and search. Supply q only for search (1–120 characters after trimming). Pages start at 1 and are capped at 500. An empty result may have zero pages.
- GET `/api/v1/catalog/{id}` refreshes a title using its stored external mapping. The detail response includes names for up to 20 cast members and director credits. Series use aggregate episode credits. Missing metadata is represented by empty arrays, empty text or null images and dates.

Trending covers a week. Upcoming lists future primary movie releases or TV premieres by popularity. Dates use UTC and metadata requests use en-US. Explicitly adult results are excluded. Native averages and counts come from Nerdo, independently of TMDB.

### Branch experiment

Lists and details may include `classification: "anime"`. The adapter uses animation genre ID 16 and Japanese original language. A nonempty origin-country list must include Japan. A missing label is inconclusive. This heuristic can miss multilingual titles or mislabel Japanese-language animation when the origin is unknown. The title stays a movie or TV series. Its URL, genres, genre references, Taste weights and UUID are unchanged. The label is excluded from imports and may be absent in Library.

Only a refreshed detail with a blank overview can supply `descriptionSource`, for example `{"provider":"tmdb","kind":"tv","id":"19"}`. The server derives the ID from the stored mapping, checks the provider response before import and verifies the returned title. The browser can then request an optional [Wikidata description](qa/unified-catalogue.md#optional-description). The detail API never waits for that lookup.

### Request limits and cache

The server shares concurrent upstream requests within one process, evicts the oldest entries at capacity and drops errors. List pages cache for five minutes (160 keys), detail metadata for one hour (400 keys) and genre dictionaries for one day (two keys). Native ratings are read separately. The application retains a sliding one-second budget of 60 catalogue operations and 20 provider calls per process. When Redis is configured, TMDB also admits at most 20 starts per rolling second across all app workers in the target environment; provider cooldowns propagate between workers. Music catalogue providers have separate shared budgets documented in [music-cache.md](music-cache.md). A configured shared-admission outage rejects provider misses rather than silently relying on local capacity. A deliberately unconfigured local or protected Preview retains only its local budgets. Retry 429 or a temporary 503 after the optional integer-second `Retry-After` hint, using backoff when absent. Add trusted hosting-perimeter per-client ingress quotas before public release. No client-supplied IP is trusted. A 503 indicates a temporary provider or database failure. A malformed query returns 400 and missing titles return 404.
