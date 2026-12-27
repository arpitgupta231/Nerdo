# Communities and taste matches

Phase 4 is local only. The [migration](../supabase/migrations/20261227010000_discovery.sql) follows Expression review. Keep the Expression schema outside the Data API. No private records are backfilled.

## From Feed

Choose **New post**, then **Tag a movie, TV show, artist or album**. Search by title or name, choose one result, or remove the tag. The existing **Write a post** action on details still works. Movie and TV tags use a Nerdo catalogue UUID. Albums use a release-group MBID and artists use an artist MBID. The existing post handler validates the reference. Music search uses type icons when artwork is unavailable.

Open **Communities** from Feed or Profile. Joining a topic adds a filtered view of Members posts tagged for that medium. Both reader and writer must currently participate. The writer must have joined before posting. A post's current audience, moderation and block rules still apply. Leaving removes the writer's posts from the topic without deleting them from Feed. Rejoining starts fresh.

## Taste matches

Choose one to five genres and explicitly turn matching on. Suggestions come from positive genres in your private Taste and start unselected. You can choose genres without a Library. Only the intersection of selected genres appears alongside the member handle and Feed link. No rating, title history, Taste score or full preference list is shared. Other members can change their picks and infer additional interests over time. Turning matching off removes your picks. Leaving Feed removes both choices and topic memberships.

## API

All operations require a completed profile. See the [OpenAPI contract](../public/openapi.json).

- GET `/api/v1/discovery` returns Feed participation, your topics and picks, and up to 20 eligible matches. More shared genres rank first, then handles in ascending order. No overlap yields no match.
- POST `/api/v1/discovery` requires Feed participation. Send `{"action":"join","community":"movie"}` or use `leave`. Other topics are `tv`, `album` and `artist`. Send `{"action":"match","genres":["Drama","Comedy"]}` to replace your choices or an empty array to turn matching off.
- GET `/api/v1/feed?community=movie` uses the existing chronological cursor. It cannot be combined with following, member or olderReply. An opted-in Feed member outside that community receives an empty timeline with `communityJoined: false`.
