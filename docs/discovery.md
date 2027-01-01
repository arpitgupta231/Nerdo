# Communities and taste matches

Phase 4 is local only. The [migration](../supabase/migrations/20261227010000_discovery.sql) follows Expression review. Keep the Expression schema outside the Data API. No private records are backfilled.

## From Feed

Choose **New post**, then **Tag a movie, TV show, artist or album**. Search by title or name, choose one result, or remove the tag. The existing **Write a post** action on details still works. Movie and TV tags use a Nerdo catalogue UUID. Albums use a release-group MBID and artists use an artist MBID. The existing post handler validates the reference. Music search uses type icons when artwork is unavailable.

Open the **Communities** dropdown from Feed to see joined topics, or Browse to discover more. The directory and Discover search load registered rows from PostgreSQL, and `/communities/[slug]` is the canonical community page. Each row has its own stable ID, slug, title, description and rules. Community pages show this metadata, membership controls and guidelines. The old `/feed?community=…` route redirects to the canonical page. Choose a joined topic in **Post to** when writing a post or review. The selection sets the audience independently of the media tag. A tagged Feed post does not automatically appear in the topic; tags instead link a visible post to its media details. Both reader and writer must currently belong to the topic, and the writer must have joined before posting. Eligible community posts also appear in the reader's general Feed. Current audience, moderation and block rules apply to every query, including detail pages. Leaving a topic withdraws visibility of new explicit posts from other readers, without deleting the author's own posts. Rejoining starts fresh for the author. Pre-migration legacy posts retain their original tag-based routing and Feed audience.

## Taste matches

Choose one to five genres and explicitly turn matching on. Suggestions come from positive genres in your private Taste and start unselected. You can choose genres without a Library. Only the intersection of selected genres appears alongside the member handle and Feed link. No rating, title history, Taste score or full preference list is shared. Other members can change their picks and infer additional interests over time. Turning matching off removes your picks. Leaving Feed removes both choices and topic memberships.

## API

All operations require a completed profile. See the [OpenAPI contract](../public/openapi.json).

- GET `/api/v1/communities?q=indie` searches registered community names, slug and descriptions literally, capped at 200 results; only your joined slugs are returned, never another member’s membership list. A completed profile is required; browsing does not join the Feed.
- GET `/api/v1/discovery` returns Feed participation, your topics and picks, and up to 20 eligible matches. More shared genres rank first, then handles in ascending order. No overlap yields no match.
- POST `/api/v1/discovery` requires Feed participation. Send `{"action":"join","community":"movie"}` or use `leave`. The registry is seeded with `movie`, `tv`, `album` and `artist`; additional operator-approved slugs work without changing the app. Unknown join targets return 404. Send `{"action":"match","genres":["Drama","Comedy"]}` to replace your choices or an empty array to turn matching off.
- GET `/api/v1/feed?community=movie` uses the existing chronological cursor. It cannot be combined with following, member or olderReply. An opted-in Feed member outside that community receives an empty timeline with `communityJoined: false`.

The `20261231010000_communities.sql` migration seeds the four legacy categories, enforces registry foreign keys on joins and explicit post destinations, and retains the old null destination behavior. It grants metadata read access only to authenticated completed profiles, never registry creation, mutation or deletion. Only approved operator changes can introduce new community slugs. Test it on the disposable/staging database before any production rollout.
