# Music catalogue

GET /api/v1/music/catalog?kind=artist&q=Radiohead or use kind=release-group for albums and other release groups. Search accepts 2-100 trimmed characters and limit 1-20 (default 10). Replace q and limit with id (MBID) for details. Use (provider, kind, id) as identity. Details may return a canonical replacement ID. Results are data.items or data.item.

One local server process shares one MusicBrainz request per second across searches and details, coalesces identical requests and caches up to 128 successful responses for five minutes. Use a shared limiter before running multiple workers. Each attempt times out after 12 seconds. Transport failures and HTTP 502/504 without Retry-After get one retry after 1.1 seconds. Invalid input returns 400, missing details 404, malformed responses 502 and busy or unavailable service 503. Back off before retrying.

Discover includes Artists and Albums (MusicBrainz release groups). A busy 503 with a short Retry-After (1-5 seconds) also allows one retry after the specified delay. Run the opt-in live route check in PowerShell with `$env:MUSICBRAINZ_LIVE=1; npm test -- tests/music-live.test.ts`.

## Detail pages

Discover links to /catalog/music/artist/{mbid} and /catalog/music/album/{mbid}. Both accept a direct visit without a search. The optional q parameter only rebuilds a local Discover link for the same category. Search rows load summaries with no detail prefetch. Invalid paths return 404. A missing provider record returns API 404 and an in-page not-found message. Temporary errors offer a retry.

Artist pages show the MusicBrainz name, type, country, area, begin area, sort name and disambiguation when supplied. Album pages request the [release group](https://musicbrainz.org/doc/MusicBrainz_API) with artist credits and releases. The title, artist credit, primary type and first release date describe the group.

The optional data.item.edition represents one valid release from the returned list, which may be incomplete. Prefer Official status, then the earliest supplied date in ISO string order (undated last, a year alone sorts before specific dates in that year), then ascending release MBID. This is not a claim about the first pressing. One release lookup requests recordings and artist credits. The panel uses edition title, status, date and country, medium position and format, and each track's printed number, title and durationMs. Recording title and duration fill missing track fields. Other edition tracklists can differ.

Both lookups hold one shared request slot and respect the one-second spacing. Identical concurrent lookups share the same work. Empty media indicates no tracks. A temporary release failure sets tracklistUnavailable, keeps the group visible, and skips caching that partial result so Retry details can fetch again. No playback or listening data is requested.

The browser loads a lazy HTTPS [Cover Art Archive front thumbnail](https://musicbrainz.org/doc/Cover_Art_Archive/API) directly using the validated edition MBID, then tries a separately labeled release-group thumbnail on failure. No referrer is sent. The archive can redirect to Internet Archive. No image is proxied or stored by Nerdo. Artwork is not CC0 and may be copyrighted. This local preview makes no public release or rights-clearance decision.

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
