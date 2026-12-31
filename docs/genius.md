# Optional Genius artist links

The iTunes catalogue remains independent. Artist pages can show a plain, exact Genius artist link from the same Wikidata metadata lookup, using the directly linked Apple ID ([P2850](https://www.wikidata.org/wiki/Property:P2850)) and unique reciprocal Genius slug ([P2373](https://www.wikidata.org/wiki/Property:P2373)). It is labeled via Wikidata. No Genius API request, account or token is needed for that outbound link. No link is guessed from the artist's name.

## Disabled official API adapter

The optional server endpoint `GET /api/v1/music/genius-artist?id=<iTunes artist ID>` must remain disabled. A protected one-shot Preview credential check returned HTTP 200 with the exact artist identity; this is authentication evidence only, not content rights. The [Genius Terms of Service](https://genius.com/static/terms) dated January 13, 2026 restrict public display, copying and redistribution of Genius content without express permission, and commercial use requires written consent. Keep both enable/review flags false unless the intended use receives the necessary express permission and current official API documentation is verified. The [developer portal](https://genius.com/developers) and [API docs](https://docs.genius.com/) do not grant such rights merely by issuing an access token. The Wikipedia artist introduction is a separate, [attributed CC BY-SA 4.0 source](wikipedia.md).

Only after documented express provider permission, configure all three **server-side only** variables in the correct environment:

- `NERDO_ENABLE_GENIUS_LINKS=true`
- `NERDO_GENIUS_TERMS_REVIEWED=true`
- `GENIUS_ACCESS_TOKEN` (developer access token)

Missing flags or invalid/missing token produce a disabled response without consulting any provider. Never put these in a `NEXT_PUBLIC_*` variable, paste secrets into chat or commit an environment file. Preview may be tested separately; production requires the existing configured shared provider gate.

The server first establishes one exact Wikidata item for the Apple artist and requires unique reciprocal [Genius numeric ID P6351](https://www.wikidata.org/wiki/Property:P6351) and P2373 slug. It then verifies the same numeric ID and exact slug from the candidate documented `https://api.genius.com/artists/{id}` artist resource. The only exposed provider field is a validated direct HTTPS canonical link. No album API, lyrics, songs, scraping, copied biographies, descriptions, HTML, images, raw provider payloads or provider identities are stored. The UI omits the optional provider link on a failure and retains any independently verified Wikidata link.

The optional adapter uses a four-second identity deadline and six-second API deadline, no automatic retry/no redirect, one in-flight request per process with exact-key coalescing and an owner-fenced shared admission lease. It adopts a deliberately conservative 60-second pause after completion or failures, honoring longer bounded Retry-After. This is not a claimed Genius rate limit. No persistent response cache or negative-result cache is added until retention rights are verified. The existing iTunes cache and ranking do not change.

The endpoint returns `disabled`, `unlinked`, `unavailable` or `ready` (with URL). Every response is private/no-store. It accepts only an exact iTunes artist ID, not an arbitrary Genius URL or search string. Any future bio excerpt or album metadata would require explicit documented provider access/rights and a new review.
