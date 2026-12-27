# iTunes metadata experiment

On 27 December 2026 the release candidate `2f9066d` was used as the local branch base. No shared data, API keys or accounts are required. The [catalogue contract](../music.md) describes the experimental and historical routes.

## Live US sample

Eleven direct HTTPS GETs to [Apple’s public Search API](https://performance-partners.apple.com/search-api), one at a time, at least 5.5 seconds apart. The cap was eleven, with no retries and a stop on a failed response or rate flag. All returned JSON labelled `text/javascript; charset=utf-8`. Timings include reading and decoding the response and exclude pacing. These are individual observations from one connection, not service benchmarks. No asset URLs were followed. The comparison with MusicBrainz uses the existing implementation and contract. Only Apple was called live.

| Request in order                                     | HTTP |  ms | Result count | Observation                                                                              |
| ---------------------------------------------------- | ---- | --: | -----------: | ---------------------------------------------------------------------------------------- |
| Artist search, Frank Ocean                           | 200  | 510 |            6 | First match 442122051, Pop                                                               |
| Artist lookup, 442122051                             | 200  | 376 |           21 | Parent plus 20 releases, 18 with that artist ID. Blonde was first                        |
| Album search, Blonde                                 | 200  | 412 |           10 | Film soundtrack first, Alizée’s Blonde third. Frank Ocean’s edition was absent           |
| Artist search, Kanye West                            | 200  | 516 |            4 | Kanye West 2715720 first, Ye 1714710847 fourth                                           |
| Artist lookup, 2715720                               | 200  | 928 |           26 | Parent plus 25 releases, 16 with that artist ID. Explicit ye 1441456689 dated 2018-06-01 |
| Album search, Kanye West ye                          | 200  | 492 |           10 | Clean ye 1441460375 second, dated 2018-06-06                                             |
| Album lookup, 1441460375                             | 200  | 340 |            8 | Parent plus 7 songs, all 7 with durations                                                |
| Artist search, Ye                                    | 200  | 367 |           10 | Ye first, Kanye West second. Both Hip-Hop/Rap                                            |
| Artist search, The Weeknd                            | 200  | 369 |           10 | 479756766, R&B/Soul first. Same display name on 1688395229, Pop                          |
| Artist lookup, 479756766                             | 200  | 542 |           26 | Parent plus 25 releases, 21 with that artist ID. After Hours and Dawn FM present         |
| Album lookup, 1146195596 from Frank Ocean’s releases | 200  | 813 |           18 | Blonde, Pop, explicit, 2016-08-20. Parent plus 17 songs, all 17 with durations           |

Search used `media=music`, `entity=musicArtist` or `album`, and `limit=10`. Lookups used `entity=album&limit=25` or `entity=song&limit=200`. All requests used `country=US`. Search results reflect that storefront and can change. Artist pages intentionally exclude different primary artist IDs, which drops some collaborations.

## Fields and gaps

- Sample artist rows contained `wrapperType`, `artistId`, `artistName`, `artistLinkUrl`, `artistType`, `primaryGenreId`, `primaryGenreName` and sometimes an AMG identifier. The type value “Artist” did not distinguish a person from a group. No biography, portrait, origin, sort name, disambiguation or linked Wikidata identity was supplied.
- Collection rows included `collectionType`, `collectionId`, `collectionName`, `artistId`, `artistName`, `collectionViewUrl`, `releaseDate`, `primaryGenreName`, `trackCount` and `collectionExplicitness`. Additional keys included price, currency, copyright and artwork URLs. No album description or canonical release-group ID appeared. The country is the store territory. The date belongs to that edition.
- Song rows included `kind`, `trackId`, `collectionId`, `trackName`, `artistName`, `discNumber`, `trackNumber` and `trackTimeMillis`. Preview and artwork URL fields were present. Neither field is returned to clients or used to request media.
- MusicBrainz groups editions and can resolve a specific release with a second call. Verified Wikidata links can supply descriptions and licensed portraits separately on historical pages. The iTunes flow gets a store edition and its songs in one lookup, with no equivalent enrichment or reliable cross-provider identity. No latency comparison with MusicBrainz was measured.

## Local checks

Node 22.24.0 and npm 11.4.2 passed formatting, lint, strict type checking, Vitest (203 passing, two opt-in MusicBrainz live cases skipped) and the Next.js production build. No database, auth, staging or production integration checks were run.

Chrome 159 used a temporary loopback server, synthetic API responses and blocked external requests. At 320, 390 and 1440 CSS pixels the artist and album results, both detail views, empty search and 429 state fit without horizontal scrolling. Keyboard submission, Tab focus, Enter activation and returning from an album to the artist query passed. The built server returned HTTP 400 for mixed IDs on both APIs and 404 for mixed IDs on both detail paths. Valid detail paths returned 200 for the respective shells. The browser checks did not call Apple or resolve a real historical post.

## Decision and local migration notes

Keep this as a read-only experiment. The artist route found Blonde where a title-only search missed it. Name matching would merge distinct IDs, and a MusicBrainz group may correspond to multiple store editions. Keep the query and edition information visible.

The existing library refers to Nerdo title UUIDs. Catalogue identifiers already key external IDs by provider and kind, with at most one ID per provider per title. A future reviewed mapping would retain all current UUIDs, map verified artists independently, and model individual editions separately from release groups. Never infer matches from titles, names, or numeric casts. Leave unresolved records untouched. Feed `music_id` is a MusicBrainz UUID. Supporting new attachments would require a separate typed reference to an internal UUID, compatible reads for old posts, server-side validation, and migration and policy tests. This draft does not change a schema or authorize writes.

[Apple’s search notes and promotional terms](https://performance-partners.apple.com/search-api) give an approximate, changeable limit of 20 calls per minute and point higher-volume users to the Enterprise Partner Feed. Per-process spacing cannot enforce a shared quota across instances. Before commercial use, confirm permitted metadata display, retention and redistribution, territory, and capacity with Apple. No commercial clearance or guaranteed capacity is assumed. Artwork would require an eligible promotional context and an adjacent approved badge linking directly to the purchase page. The text link alone does not meet that condition. The experiment uses only local icons and metadata.
