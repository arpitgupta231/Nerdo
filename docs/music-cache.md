# Optional public music cache

The two public music GET handlers can share normalized catalogue metadata. Cache configuration is optional. Keep it disabled until the target environment, provider terms and rollout have been approved. This change needs no database migration or browser configuration.

## Scope and retention

| Public catalogue result                                                                     | Maximum Redis lifetime |
| ------------------------------------------------------------------------------------------- | ---------------------- |
| Nonempty artist or album search, either provider                                            | 5 minutes              |
| US iTunes artist with discography                                                           | 1 hour                 |
| US iTunes album with ordered tracks                                                         | 24 hours               |
| MusicBrainz artist with discography or release group with representative edition and tracks | 7 days                 |

Each successful publication sets a fixed expiry. Hits never extend it. Discographies and tracks live inside their parent detail. The limits apply to the bounded results displayed by [Discover](music.md), with no extra provider pages or background refreshes. An optional iTunes search expansion can reuse one artist detail. A failed expansion leaves the search usable without publishing it.

Both handlers validate inputs before cache access. The cache checks a strict field list, provider, kind and identity on both write and read. Entries with extra fields, invalid store links, mismatched detail IDs, missing lists, known track-count mismatches or unavailable tracklists are ineligible. A MusicBrainz alias resolving to a different MBID stays uncached here. The cache cannot detect valid-looking omissions in an upstream response.

- Only public names, credits, IDs, release and track facts, US store links and related display fields from the mapped music responses are eligible. No raw responses, promotional assets, artwork URLs, audio, descriptions, ratings, accounts, recent searches, request headers, sessions, credentials, Spotify data or database records enter Redis. The API retains `private, no-store`.
- A SHA-256 digest covers provider, storefront where applicable, operation, kind, and either the exact validated ID or the trimmed search term and result limit. Raw query strings are excluded. Digests of common queries can be guessed. Treat the store as private infrastructure and restrict access and logging accordingly.
- Internal verification uses the direct provider paths. Only the public routes opt into Redis. A shared hit never authorizes a write, changes a Nerdo UUID or joins provider identities.
- At base `2ecc742`, iTunes had no response cache. MusicBrainz keeps its existing five-minute, 128-entry per-process cache and coalescing, now with hashed URL keys. Local hits cannot restart the retention window in Redis. The [screen catalogue](catalog-api.md) has separate local list, detail and genre caches. Those and the browser's optional enrichment remain outside Redis.

## Provider rights and capacity

- [Apple's Search API guidance](https://performance-partners.apple.com/search-api) recommends caching search and lookup requests for large sites. It specifies no retention period. The short windows above are engineering choices for temporary metadata reuse. Confirm commercial display, retention, redistribution, territory and volume before rollout. Artwork requires a qualifying promotional context and an adjacent approved purchase badge linking directly to the store. An ordinary text link is insufficient. Keep artwork and previews excluded. Apple's approximate limit is 20 requests per minute and can change.
- The [MusicBrainz field list](https://musicbrainz.org/doc/MusicBrainz_Database) and [data license](https://musicbrainz.org/doc/About/Data_License) permit reuse of CC0 core facts. Exclude supplemental CC BY-NC-SA data, tags, ratings, annotations and cover art. Observe [API access terms](https://musicbrainz.org/doc/MusicBrainz_API), including client identification, one call per second and separate commercial arrangements. A linked [Wikidata](https://www.wikidata.org/wiki/Wikidata:Licensing) QID is structured data. No Wikipedia prose or Commons media is copied.
- No shared retention was added for [TMDB](https://developer.themoviedb.org/docs/faq). Its attribution and commercial licensing requirements still apply. Provider pacing and cooldowns remain local to a process. Distinct misses across workers can exceed a provider quota. Resolve shared ingress and provider limits before scaling out.

## Deployment after approval

Use a separate, access-controlled Upstash database per environment, preferably a single region near the server. Do not share this namespace between preview and production. Supply only these [Upstash Node REST settings](https://upstash.com/docs/redis/sdks/ts/deployment) through the hosting platform's server-side secret settings.

- `UPSTASH_REDIS_REST_URL` must be the HTTPS origin `https://<database>.upstash.io`, with no port, path, query, user info or fragment. A single trailing slash is accepted.
- `UPSTASH_REDIS_REST_TOKEN` must be a write-capable REST token for that database. Limit access to `GET`, `SET`, `EVAL` and `DEL` on `nerdo:music:v1:*` where supported. Never use a public client variable.

Restart only the approved app instances after configuration changes. To disable, remove the two settings and restart those instances. Let entries expire. No flush is needed. An absent setting, invalid configuration or failed initial Redis command falls back to existing provider behavior. Each SDK command has a 400 ms abort signal, no retries and no HTTP response caching. Transport errors are suppressed. A failed publish leaves the original provider result usable. Monitor aggregate commands, storage, errors, rate limits and latency on the approved environment without logging request bodies or headers.

## Bounds and ownership

Per source there are 256 search slots and 1,024 detail slots. The full digest prefixes each value. A collision can evict an entry but cannot serve it to another query. Each value including the prefix is capped at 64 KiB of UTF-8. The total is at most 2,560 values or 160 MiB of payload per namespace plus key, lease, allocator and service overhead. Each slot can have one temporary fill key. Keep headroom for old namespace versions and overhead.

Each process joins identical in-flight requests and admits at most 32 distinct pending operations when configured. A miss takes a 70-second [SET NX EX](https://upstash.com/docs/redis/sdks/ts/commands/string/set) lease with a random owner and rechecks the value. A single [EVAL](https://upstash.com/docs/redis/sdks/ts/commands/scripts/eval) compares ownership before publishing with expiry and deleting the lease. A failed or skipped fill only releases its own lease. A worker that loses ownership cannot overwrite a successor. Expiry recovers abandoned leases.

A peer waits at most three reads after delays of 200, 600 and 1,500 ms, plus command time. A still-busy key or full local queue uses the existing 429 (iTunes) or 503 (MusicBrainz) response. Different queries colliding on an active slot bypass the cache. Expiry, eviction and connectivity failures can allow duplicate public fetches. These leases are solely for reducing duplicate reads. Never use them for database consistency or quotas.

## Cost estimate

[Upstash billing](https://upstash.com/docs/redis/overall/billing) counts a script plus each executed Redis call. The following estimates assume one region and successful Redis transport.

| Path per cache operation                           | Billed commands |
| -------------------------------------------------- | --------------: |
| Disabled, or joined in-process                     |               0 |
| Hit                                                |               1 |
| Miss, lease, recheck, successful publish           |               7 |
| Same path with release only, including recheck hit |               6 |
| Same path after losing ownership                   |               5 |
| Different digest holding slot                      |               3 |
| Peer waiting for same fill                         |             4–6 |

A normal fill uses four HTTP requests. The final one costs four commands including the script, owner read, expiring write and deletion. An optional artist expansion adds its own cache operation. At 90,000 hits and 10,000 successful fills, 160,000 commands cost about **$0.32** at $0.20 per 100,000 on pay-as-you-go. This is an illustration, with no measured hit ratio. Add replicated writes and average storage across replicas at $0.25/GB-month. The first 200 GB/month of bandwidth is included on that plan, then $0.03/GB. The free tier lists 500,000 monthly commands, 250 MB and 10 GB of bandwidth. Verify current limits, plan and budget before enabling.

## Offline checks

Run `npm test -- tests/music-cache.test.ts tests/itunes.test.ts tests/music.test.ts` and the [README checks](../README.md#checks). The cache suite uses synthetic provider responses, fake Redis state and a stubbed SDK transport. It checks command serialization and models conditional Lua behavior. Real Lua execution, hosted permissions, replication, latency, provider availability and billing require separate approved verification.
