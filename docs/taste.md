# Private taste profile

GET /api/v1/taste requires a verified user with a completed profile. No query parameters are accepted. The data envelope contains version (1), ratings count, favourites count, total viewings, genres and directors. Each dimension is a descending list of name and signed score pairs. The private web page shows up to four positive connections per dimension, explained by titles rather than raw scores.

For each distinct title, a rating contributes twice the star value minus 5.5, a favourite adds four and the first three diary entries each add half a point. Unrated titles have zero rating contribution. All viewings count in the summary. Watchlist status, review text, provider votes and other users have no effect.

Divide each title score equally among its distinct genres and independently among its distinct directors. Round each share to thousandths before summing. Missing metadata contributes nothing to that axis. Break ties by ascending name in JavaScript string order. Example: a 4.5-star favourite seen twice contributes 8.5 points to its sole director and 4.25 each to two genres.

Recompute on read from the owner's current library and stored metadata. The [matching screen](discovery.md) can suggest positive genres privately. Matching compares only the genres each member explicitly chooses. It never compares private vectors. When available, each result includes an optional provider-scoped id. For example, tmdb:person:42 and tmdb:genre:42 are distinct. Repeated identities count once per title. For aliases, use the lexicographically smallest observed label. Equal scores and names sort by ID. The version 1 weights stay unchanged. Legacy names occupy a separate namespace and can still combine namesakes or split a person's history until refreshed.

## Private web portrait

The same owner-scoped query returns the titles behind each genre and director; no extra provider calls or other members’ data are used. The web portrait shows up to two titles with the largest positive contributions and, where present, one contrasting title with the strongest negative contribution. Ties use title name then internal ID. Each example lists the actual rating, favourite or diary activity, not an inferred reason for watching. Multiple diary entries for one title never count as multiple supporting titles. Positive support from a single title is presented as a starting point, and missing credits or non-positive totals do not become preferences. The signed v1 API and scoring weights are unchanged; per-title explanations are not added to the API response.

## Proposed backfill (requires separate approval)

Inventory missing references by provider, kind and external ID. Take a backup and dry-run a small sample on an isolated clone. Fetch exact title details in bounded, rate-limited batches. Verify the provider ID and kind and compare credit sets. Skip ambiguous, removed or conflicting titles. Never infer IDs by matching names across titles. Populate only missing references under the importer lock with a conditional update, leaving text arrays and member data intact. Checkpoint batches and compare counts, aliases and sample scores before continuing. Retain before-images for rollback. No hosted backfill runs as part of the migration.
