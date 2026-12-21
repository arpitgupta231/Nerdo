# Vision and requirements

Nerdo aims to help people express who they are through culture and eventually meet others through shared interests.

## Confirmed Phase 1

- Visitors can register, confirm email, sign in and sign out. Sessions survive reloads. Protected pages redirect signed-out visitors.
- Members without a profile complete onboarding. Each chooses a unique handle, display name and short biography. A conflicting handle must leave existing data intact.
- Other users cannot read or modify these records or private files. Storage is provisioned without an upload UI.
- Web and future mobile clients share versioned, validated JSON profile operations. Deliverables include reproducible migrations, OpenAPI, continuous checks and a TMDB adapter.

## Roadmap

Only Phase 1 is approved. Subsequent phases, their order and release criteria are proposals.

| Phase                 | Scope                                               | Exit criteria                                                           |
| --------------------- | --------------------------------------------------- | ----------------------------------------------------------------------- |
| 1 · Foundation        | Identity, profiles, API, storage and tooling        | Checks pass and two-account staging smoke test verifies isolation       |
| 2 · Culture           | Licensed catalog lookup, personal lists and ratings | Provider terms, attribution, deletion and privacy controls verified     |
| 3 · Expression        | Posts, relationships and chronological feed         | Audience controls, blocks, reports and moderation tested                |
| 4 · Discovery         | Opt-in matching and communities                     | Consent, abuse prevention and recommendation quality evaluated          |
| 5 · Conversation      | Messaging and notification preferences              | Delivery, retention, blocking and safety reviews pass                   |
| 6 · Mobile and launch | Flutter, localization and operations                | Contract parity, load tests, recovery drill and staged release complete |

Revisit privacy, cost, safety and accessibility at each milestone.
