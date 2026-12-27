# Vision and requirements

Nerdo aims to help people express who they are through culture and eventually meet others through shared interests.

## Confirmed Phase 1

- Visitors can register, confirm email, sign in and sign out. Sessions survive reloads. Protected pages redirect signed-out visitors.
- Members without a profile complete onboarding. Each chooses a unique handle, display name and short biography. A conflicting handle must leave existing data intact.
- Other users cannot read or modify these records or private files. Storage is provisioned without an upload UI.
- Web and future mobile clients share versioned, validated JSON profile operations. Deliverables include reproducible migrations, OpenAPI, continuous checks and a TMDB adapter.

## Roadmap

Phases 1 and 2 are complete. Phase 3 Expression is on isolated staging. Phase 4 Discovery is approved for local development and required for release. Phase 2 covers movie and TV discovery, half-star ratings, private spoiler-aware reviews, favourites, watchlists, collections, diary entries and deterministic taste profiles. Only rating summaries are public. Later phases are proposals.

MusicBrainz catalogue lookups and Cover Art Archive thumbnails are implemented for Discover. Spotify Recently Played remains a disabled-by-default private local prototype. No additional provider access, artwork distribution, hosted migration or release is approved. Letterboxd and Moctale remain on hold.

Expression requires explicit participation and new posts. Only opted-in handles and voluntarily shared content enter the member space. Library, diary, reviews and Taste stay private. No automatic sharing. Phase 4 adds [optional communities and genre matching](discovery.md). Messaging remains deferred.

| Phase                 | Scope                                             | Exit criteria                                                           |
| --------------------- | ------------------------------------------------- | ----------------------------------------------------------------------- |
| 1 · Foundation        | Identity, profiles, API, storage and tooling      | Checks pass and two-account staging smoke test verifies isolation       |
| 2 · Culture           | Movie and TV catalogue, private library and taste | Provider terms, attribution, deletion and privacy controls verified     |
| 3 · Expression        | Posts, relationships and chronological feed       | Audience controls, blocks, reports and moderation tested                |
| 4 · Discovery         | Opt-in matching and communities                   | Consent, abuse prevention and recommendation quality evaluated          |
| 5 · Conversation      | Messaging and notification preferences            | Delivery, retention, blocking and safety reviews pass                   |
| 6 · Mobile and launch | Flutter, localization and operations              | Contract parity, load tests, recovery drill and staged release complete |

Revisit privacy, cost, safety and accessibility at each milestone.
