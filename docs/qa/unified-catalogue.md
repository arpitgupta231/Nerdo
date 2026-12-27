# Unified catalogue experiment

Local branch `experiment/unified-catalogue` starts at `20d9cbc87a2435e45e1b64d1f9aa220ae23d1811`. The [earlier US sample](itunes.md) belongs to that base. This experiment makes no provider choice for main.

| Area          | iTunes base                                                          | Unified branch                                                                                                        |
| ------------- | -------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Music         | US search, artist releases and edition tracks mapped to iTunes types | Same results and v1 routes behind an edition contract. Same-name rows show distinct store IDs.                        |
| Movies and TV | TMDB metadata resolves to a Nerdo UUID                               | Same import and UUID. Anime appears as a display label. Wrong-kind or mismatched detail responses fail before import. |
| Missing text  | Linked descriptions on historical MusicBrainz pages                  | New details share an optional, exact-ID Wikidata lookup. Supplied screen synopses win.                                |
| Member data   | UUID-backed screen saves and historical MBID attachments             | Unchanged. No music import, schema change, backfill, new write path or automatic merge.                               |

## Optional description

The browser sends one anonymous metadata query after rendering an artist, edition or a screen detail with a blank overview. Search pages, related rows, tracks and existing synopses trigger none. The query uses a public ID and fixed properties. Album details also request [optional cover identifiers](../music.md#optional-cover-art-archive-discovery) in the same query. Wikimedia can see the visitor’s network address. Credentials and referrers are omitted, redirects are refused and navigation cancels the request. The five-second deadline only applies to enrichment.

| Detail                  | Exact external identity                                                        | Official Wikidata property                            |
| ----------------------- | ------------------------------------------------------------------------------ | ----------------------------------------------------- |
| Artist                  | US Apple artist ID                                                             | [P2850](https://www.wikidata.org/wiki/Property:P2850) |
| Album, EP or single     | US Apple collection ID for that edition                                        | [P2281](https://www.wikidata.org/wiki/Property:P2281) |
| Movie, including anime  | [TMDB movie ID](https://developer.themoviedb.org/reference/movie-details)      | [P4947](https://www.wikidata.org/wiki/Property:P4947) |
| Series, including anime | [TMDB series ID](https://developer.themoviedb.org/reference/tv-series-details) | [P4983](https://www.wikidata.org/wiki/Property:P4983) |

The lookup uses [direct, best-ranked statements](https://www.mediawiki.org/wiki/Wikibase/Indexing/RDF_Dump_Format#Truthy_statements). It checks for a second item or a second value on the same property, even when English text is absent. Only one matching row with a canonical item URI and a short plain English description is displayed. Disambiguation pages, ambiguous editions, incomplete responses, outages and throttling leave the core page intact. No name search or fallback to another provider occurs.

The description links to the item and identifies [Wikidata’s CC0 terms](https://www.wikidata.org/wiki/Wikidata:Licensing). The lookup adds no Wikipedia excerpts, Commons portraits, Apple artwork, playback or previews. Historical MBID pages retain their [separate identity and image checks](../music.md#linked-descriptions).

## Provisional retention design

For review only. No new cache, expiry behavior or provider retry is implemented. Provider terms and a privacy review must permit any retention first. The durations below are candidate upper bounds, not provider guarantees. Keep only data needed for the view.

| Data                                       | Candidate freshness window | Scope                                                                    |
| ------------------------------------------ | -------------------------- | ------------------------------------------------------------------------ |
| Search and discovery                       | 5 minutes                  | Provider, storefront or locale, kind, query, filters and page or limit   |
| Artist releases and screen details         | 1 hour                     | Provider, storefront or locale, kind and exact ID                        |
| Edition track metadata or genre dictionary | 24 hours                   | Exact edition and storefront, or screen kind and language                |
| Optional description                       | 24 hours                   | Property, exact external ID and language. Recheck uniqueness on refresh. |

Keep failures and ambiguous matches out of retained results. Leave member data, ratings, identity mappings and historical links outside any metadata expiry rule. iTunes responses have no application cache in this branch. The [existing TMDB behavior](../catalog-api.md#existing-limits) is unchanged.

## Migration risks and release gates

1. Preserve `catalog_titles.id` and the `catalog_identifiers` key of provider, kind and external ID. A movie and series can share a number. One title can have only one mapping per provider. A MusicBrainz release group may have several Apple editions. Keep those editions distinct and leave uncertain identities unresolved.
2. Before any writable music path, review an exact-ID crosswalk for artists and individual releases. Existing post `music_id` values are MusicBrainz UUIDs. A new attachment format would need separately approved typed references, compatible historical reads, forward migrations and policy tests. Verify saved ratings, posts, diary, collections and Taste against a disposable database before rollout.
3. Review Apple metadata permissions, territory and [promotional conditions](https://performance-partners.apple.com/search-api), [TMDB licensing and credits](https://developer.themoviedb.org/docs/faq), [Wikimedia request limits](https://www.mediawiki.org/wiki/Wikidata_Query_Service/User_Manual#Query_limits) and disclosure of direct browser requests. Apple artwork stays excluded until the actual purchase context and approved badge are verified. Any new portrait needs exact subject and file-level rights evidence.
4. Validate real identity coverage, anime false positives and omissions, and signed-in behavior separately. Obtain Arpit’s explicit approval before choosing a provider for main, merging, pushing, changing hosted data or deploying. Local rollback is to keep using the base branch. No data conversion needs reversing.

## Cover extension verification on 28 December 2026

Application commit `d208fba89fda63fa65d58647fe2ce2f5d0e07782` passed formatting, lint, strict type checking and the Next.js production build on Windows with Node 22.24.0 and npm 11.4.2. All 76 focused cases passed across the album cover, catalogue Wikidata, music page, iTunes, historical Wikidata and MusicBrainz suites. The full run included those cases and passed 238 tests across 34 files. Two opt-in MusicBrainz live cases were skipped.

The unmodified production server returned 200 for historical and iTunes album shells, 404 for their swapped ID formats and 400 for both mixed-ID API requests. Historical navigation and cover source order were also checked in fixtures. No historical image was requested.

The browser used a temporary loopback proxy with external connections and images blocked. It supplied synthetic API and Wikidata responses, substituted local artwork URLs and injected synthetic permissions into the served JavaScript in memory. The checked-in permission list remained empty. These checks exercise presentation and validation without establishing live query compatibility, real-world identity coverage or rights clearance.

- The same collection showed the placeholder with an empty list and the pinned release thumbnail with a matching fixture permission. The group-only edition displayed its distinct artwork and the edition disclaimer. Both showed source, credit and image terms. Tab reached the terms link with visible focus.
- A simulated image 404 returned to the placeholder after one request. Missing permission and conflicting group IDs produced no image request. Descriptions and tracks stayed visible. Each album detail used one mock P2281 query. The artist query requested neither MusicBrainz cover property.
- Switching from a delayed edition through the artist to another same-name edition aborted the old lookup. Only the new edition’s cover and description appeared. Store IDs and search context stayed distinct.
- Album views fit at 320, 390, 1280 and 1440 CSS pixels across the tested states. Two later resize attempts failed to repaint the preview, so the delayed switch and artist navigation ran at 1440 pixels. No narrow-screen switch is claimed.

No live provider, authenticated member, hosted or database policy checks were run. The worktree had no configured database or Docker command. Before enabling real covers, independently confirm the exact release or representative group linkage and per-file rights described in the [cover policy](../music.md#optional-cover-art-archive-discovery).

## Local evidence on 27 December 2026

Tested application commit `aa7d3b5ee917247481a1af7a3da7fddb9963958e` on Windows with Node 22.24.0 and npm 11.4.2. The final documentation commit contains the evidence.

- A clean install, formatting, ESLint, Next.js type generation, strict TypeScript and the Next.js 16.5.3 production build passed. Vitest passed 227 tests and skipped the two opt-in MusicBrainz live cases. Provider payloads, catalogue storage and member operations were fixtures.
- The loopback production server passed 13 HTTP checks. These covered Discover, valid iTunes and historical page shells, incorrect ID families on pages and APIs, rejected mixed queries, rejected `kind=anime` and the served OpenAPI contract. A shell returning 200 verifies routing only.
- A Chromium 152 browser used a temporary loopback fixture service with external requests blocked. Discover and music pages used the production build with synthetic API responses. Checks covered keyboard submission, visible Tab focus including the Wikidata link, opening a release with Enter, returning to the original query, artist credits, same-name identities, empty results, a missing album, disc ordering and long track text. Artist and album details fit at 320, 390 and 1440 CSS pixels.
- The artist’s releases appeared before a delayed description. Search sent no description request. A unique artist and album each showed their own source. An ambiguous artist result added no description. A simulated 429 left the edition and tracklist usable.
- Movie and TV searches retained their UUID links, original kind, Anime label and a single TMDB credit. For details, a separate browser fixture mounted the actual `TitleDetails` component with built CSS and guest responses at the same three widths. The series with a blank overview used P4983. The movie with an existing synopsis made no lookup. Both retained the rating and UUID post link. This bypassed the server page’s database lookup.

No live catalogue or enrichment request was run. Official documentation checks establish the property meanings only. The worktree had no configured database, provider credentials or local Docker command. Database policy and integration tests, signed-in saves, historical post resolution with real data, the complete database-backed title route and hosted checks remain unverified.
