# Music catalogue

## Discover sources

Discover’s Artists and Albums tabs search the US store. Existing Discover links still use `kind=artist` and `kind=release-group`. Choose MusicBrainz in the source selector to repeat the same query with `source=musicbrainz`. Music post actions use MusicBrainz UUIDs, including on store pages with an exact verified link. Switching sources never maps one provider ID to another. A result opens `/catalog/music/itunes/{artist|album}/{decimal-id}`. Optional `q` and `from` rebuild the Discover link when browsing between pages. Artist and album links do not prefetch details.

GET `/api/v1/music/itunes?kind=artist&q=Frank+Ocean` or `?kind=album&q=Blonde` returns `data.items`. The query accepts 2–100 trimmed characters and an optional unpadded limit of 1–20 (default 10). Use `?kind=artist&id=442122051` or `?kind=album&id=1146195596` for `data.item`. IDs are positive, unpadded decimal strings within JavaScript’s safe integer range. Unknown, duplicate and mixed parameters return 400.

Search ranks up to 20 artist or 50 album candidates before applying the requested result limit. Exact artist names and title plus artist matches in either order take priority. At comparable relevance albums precede singles. Store order breaks ties. When the album is missing, one unambiguous whole artist credit in the query can trigger one additional paced discography lookup. This needs an Apple artist ID from search and a matching lookup parent. Overlapping collection IDs are deduplicated and an unavailable lookup leaves the original search usable. Artist lookup selects releases with the same artist ID from up to 25 results, which can include singles, EPs and multiple editions. Album lookup keeps up to 200 songs with matching collection IDs, ordered by disc and track. The count can include entries omitted from the song list. No biographies, portraits, descriptions, artwork, previews or playback are supplied by this integration. Detail links go to a matching US Apple Music page when validated.

Discover shows store IDs next to duplicate names. After a detail renders, the browser can fill the missing description from [one exact Wikidata match](qa/unified-catalogue.md#optional-description). The search results, discography and tracklist never trigger these lookups for their rows.

The [optional server cache](music-cache.md) covers mapped public results for both music sources. Each iTunes process allows one active upstream call, spaces starts by 3.5 seconds, refuses redirects, times out after 12 seconds and never retries automatically. A busy slot returns 429. A provider 403, 429 or Retry-After pauses calls for at least one minute and honors longer waits. An empty lookup returns 404, an invalid response 502 and an outage 503. See [sample results and adoption limits](qa/itunes.md).

### Album ratings

Authenticated members can rate or favourite a MusicBrainz release group or an exact US store edition through [Library](library-api.md#album-ratings). The server maps provider references to existing Nerdo title UUIDs. Store IDs are never used as member IDs, post attachments or Library primary keys.

A direct Apple collection (P2281) to group (P436) link can identify a post tag but cannot identify an edition. For a shared rating the server also requires a single release (P5813), matching MusicBrainz representative release and reciprocal Wikidata item. Conflicting or incomplete evidence fails closed. If a successful lookup finds no item, no links, or only a verified group, the server can instead verify the exact collection with Apple and rate just that edition. Upstream errors cannot create new edition identities. Once stored, votes stay on their original UUID. Conflicting aliases require review, never automatic reconciliation.

The importer retains the external identifier and a generated edition label for an Apple-only entry. No store artwork, audio or provider description is copied. MusicBrainz group labels use the release-group name and artist credit. Ratings and favourites appear in Library, with no change to screen Taste signals or music post eligibility.

### Optional Cover Art Archive discovery

On iTunes album details, the existing browser query for the exact [Apple collection ID (P2281)](https://www.wikidata.org/wiki/Property:P2281) also asks for direct [MusicBrainz release IDs (P5813)](https://www.wikidata.org/wiki/Property:P5813) and [release-group IDs (P436)](https://www.wikidata.org/wiki/Property:P436). Names, artist credits and tracklists play no part in matching. Searches and artist pages do not request these properties.

One unambiguous item and one Apple ID are required. Each MusicBrainz property is aggregated separately so conflicting values cannot be hidden by the two-row identity limit. Prefer one valid release ID. If none is present, a single valid group ID can identify representative artwork. Malformed, incomplete or conflicting identifiers suppress the cover while allowing valid descriptive text to remain. A missing English description does not disqualify an otherwise valid cover candidate. A release ID identifies a MusicBrainz edition. Its presence on the same item does not establish that the store edition uses identical art.

**Image permission is separate.** The [archive policy](https://musicbrainz.org/doc/Cover_Art_Archive#Policy) gives no general clearance. The [CAA API](https://musicbrainz.org/doc/Cover_Art_Archive/API) describes `approved` as a MusicBrainz edit decision. Neither that flag nor the CC0 status of Wikidata metadata licenses the image.

The reviewed list in [album-cover.ts](../src/modules/album-cover.ts) is empty. Before adding a record, verify the US collection, Wikidata item, link kind and MBID together. Confirm the source release and exact CAA front image ID, including group membership for representative artwork. Confirm permission for the album detail use, required public credit and HTTPS terms. Keep private evidence out of the client bundle. A matching record pins the 250px thumbnail to the reviewed release and image ID because the archive’s default front image can change. Group artwork is labeled as such and may vary by edition.

With no qualifying record, the page shows “Cover unavailable” and sends no CAA request. A failed image returns to that placeholder without trying another file. No Apple image, cover import, application cache, audio request, identity write or API change is involved. The historical MusicBrainz flow below retains its own source order.

## MusicBrainz compatibility

GET /api/v1/music/catalog?kind=artist&q=Radiohead or use kind=release-group for albums and other release groups. Search accepts 2-100 trimmed characters and limit 1-20 (default 10). Replace q and limit with id (MBID) for details. Use (provider, kind, id) as identity. Details may return a canonical replacement ID. Results are data.items or data.item.

One local server process shares one MusicBrainz request per second across searches and details, coalesces identical requests and caches up to 128 successful responses for five minutes. Use a shared limiter before running multiple workers. Each attempt times out after 12 seconds. Transport failures and HTTP 502/504 without Retry-After get one retry after 1.1 seconds. Invalid input returns 400, missing details 404, malformed responses 502 and busy or unavailable service 503. Back off before retrying.

A busy 503 with a short Retry-After (1-5 seconds) also allows one retry after the specified delay. Run the opt-in live route check in PowerShell with `$env:MUSICBRAINZ_LIVE=1; npm test -- tests/music-live.test.ts`.

## Detail pages

Legacy links to /catalog/music/artist/{mbid} and /catalog/music/album/{mbid} accept a direct visit without a search. The optional q parameter only rebuilds a local Discover link for the same category. Invalid paths return 404. A missing provider record returns API 404 and an in-page not-found message. Temporary errors offer a retry.

Artist pages show the MusicBrainz name, type, country, area, begin area, sort name and disambiguation when supplied. Album pages request the [release group](https://musicbrainz.org/doc/MusicBrainz_API) with artist credits and releases. The title, artist credit, primary type and first release date describe the group.

The optional data.item.edition represents one valid release from the returned list, which may be incomplete. Prefer Official status, then the earliest supplied date in ISO string order (undated last, a year alone sorts before specific dates in that year), then ascending release MBID. This is not a claim about the first pressing. One release lookup requests recordings and artist credits. The panel uses edition title, status, date and country, medium position and format, and each track's printed number, title and durationMs. Recording title and duration fill missing track fields. Other edition tracklists can differ.

Both lookups hold one shared request slot and respect the one-second spacing. Identical concurrent lookups share the same work. Empty media indicates no tracks. A temporary release failure sets tracklistUnavailable, keeps the group visible, and skips caching that partial result so Retry details can fetch again. No playback or listening data is requested.

In local development only, the browser can load a lazy HTTPS [Cover Art Archive front thumbnail](https://musicbrainz.org/doc/Cover_Art_Archive/API) directly using the validated edition MBID, then try a separately labeled release-group thumbnail on failure. No referrer is sent. The archive can redirect to Internet Archive. No image is proxied or stored by Nerdo. Artwork is not CC0 and may be copyrighted. All built deployments, including Preview and Production, show an unavailable placeholder for these unreviewed historical sources, including the favourite album shelf. The exact file-specific reviewed store artwork flow above is unchanged.

## Selected discography

Artist details include release groups in the same [MusicBrainz lookup](https://musicbrainz.org/doc/MusicBrainz_API#Lookups). The provider selects up to 25 linked groups by ID. This sample can omit recent or popular releases. Nerdo retains Albums, EPs and Singles by primary type, deduplicates by release-group MBID and sorts the sample by descending first release date, then MBID. Undated groups appear last. Searches do not include this field.

`data.item.discography` contains only `id`, `title`, `type` and `firstReleaseDate` per entry. An empty list means no matching groups in the sample. Missing or unusable group data yields `null` and leaves the artist visible. Each category initially shows four entries. Expanding it makes no request. Only following a release link opens the existing album page. Source: [MusicBrainz core catalogue data](https://musicbrainz.org/doc/About/Data_License). No artwork, annotations or track data is requested for this view.

## Linked descriptions

The artist and release-group lookups include `url-rels`. Only a unique active [artist](https://musicbrainz.org/relationship/689870a4-a1e4-4912-b17f-7b2664215698) or [release-group](https://musicbrainz.org/relationship/b988d08c-5d86-4a57-9557-c83b399e3580) Wikidata relationship with a canonical item URL supplies the optional `data.item.wikidataId`. Search rows never include it.

After the main content renders, the browser makes one optional anonymous [Wikidata query](https://www.wikidata.org/wiki/Wikidata:SPARQL_query_service) for the English description and, for artists only, a candidate [P18 image](https://www.wikidata.org/wiki/Property:P18). The item must link back to the canonical MBID via [P434](https://www.wikidata.org/wiki/Property:P434) for artists or [P436](https://www.wikidata.org/wiki/Property:P436) for release groups. The query excludes [disambiguation pages](https://www.wikidata.org/wiki/Q4167410). No name matching or Wikipedia extracts are involved.

The request sends public catalogue identifiers directly to Wikimedia without cookies or a referrer. As with other browser requests, the provider sees the network address. Missing, ambiguous or failed results and requests exceeding five seconds leave the original page intact. The description links to its source item and credits [Wikidata under CC0](https://www.wikidata.org/wiki/Wikidata:Licensing).

## Artist portraits

One unambiguous P18 file can trigger two anonymous Commons metadata reads. [Imageinfo](https://www.mediawiki.org/wiki/API:Imageinfo) must identify the same JPEG, a plain creator name, an own-work credit, a Commons file page and an explicit matching license URL. [CommonsMetadata](https://www.mediawiki.org/wiki/Extension:CommonsMetadata) warns that multi-license summaries can be unreliable. The file's [structured statements](https://commons.wikimedia.org/wiki/Commons:Statements) must also identify a photograph, depict the exact artist and agree on copyright status and licensing.

Supported credits are CC BY 4.0, CC BY-SA 4.0, CC0 1.0 and explicitly marked public domain with a matching public-domain statement. Ambiguous claims, custom credit instructions, restrictions and unsupported metadata keep the microphone visible. Only after these checks does the browser request an uncropped Commons thumbnail. The header credits the creator and links the file page and license on successful display. Requests omit credentials and referrers, reject redirects and share a six-second portrait deadline. Search results and album pages do not request portraits.

## Album search relevance

For a single word of 6–16 ASCII letters, one MusicBrainz query includes the literal title and up to 13 quoted two-word variants with at least two letters per word. Only exact space-insensitive matches or titles containing the original compact spelling survive that expansion. Other queries use the literal phrase. Album searches rank up to 100 real candidates before applying the requested limit. Exact titles ignoring case and whitespace come first, then Album type within each tier. Among exact albums, a larger release count wins. Ties retain provider order. Artist queries and edition selection are unchanged.
