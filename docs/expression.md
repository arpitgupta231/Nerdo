# Expression · local preview

Open /feed after onboarding. Joining exposes your current handle to other participants. A profile rename also changes your feed handle. No email, biography, library, diary, review or Taste data is copied into posts. Leaving deletes membership, follows, posts, replies and reactions through foreign keys. Blocks survive leaving. Reports about removed material cascade away. Reports you filed on remaining material persist until the target or your account is removed.

Use **Write a post** on a movie, TV, album or artist page to attach one internal link, or write original text. The audience defaults to Only me. Members means all participants. Mutuals requires both follows. Replies and hearts inherit the current post audience, including subsequent changes. Blocking removes both follows and filters discovery, posts, replies and hearts in both directions. Unblocking does not restore follows.

## API v1

GET /api/v1/feed requires a completed profile. It returns membership state before participation. The default order is newest first, with UUID as the timestamp tie-breaker. Send the last post's created and id as before and last together for ten more rows. General, following and community timelines exclude the viewer?s posts before pagination. The Posts section on /profile uses member with the authenticated viewer ID. Other member timelines and individual reply threads retain audience checks. q filters directory handles by literal substring. Results include up to 20 people, up to 30 visible replies per post and visible heart counts. When moreReplies is true, pass olderReply alone with the last reply UUID to load the next slice of that thread. Visibility is checked again on every page. A removed or blocked cursor returns no posts. Moderators see the first 20 pending reports in creation and UUID order. moreReports indicates a backlog. Processing decisions advances the queue.

POST /api/v1/feed accepts one strict command per JSON request. See [OpenAPI](../public/openapi.json) for the union and response shapes. The server derives identity. Film and TV attachments use internal title UUIDs. Music uses a validated artist or release-group MBID and the existing paced lookup. No new provider credentials or artwork storage.

## Migration preview

Apply 20261224030000_expression.sql only to disposable local databases after member integrity. It adds a unique profile ID and username pair for a cascading handle reference, then creates members, follows, blocks, posts, comments, hearts, moderators and reports in the unexposed expression schema. All eight tables have RLS. Anonymous roles have no access. Column grants reserve identity, timestamps, moderation flags and report evidence for the database. No existing member is enrolled or made a moderator. Keep expression outside the Supabase Data API.

The 20261224040000 follow-up requires active membership for staff access. Both RLS and the review trigger exclude subjects and reporters. Subject deletion cascades to reports. Reviewer deletion clears the reference while preserving the decision. A partial index covers non-hidden replies ordered by post, timestamp and UUID.

The migration owner can seed a disposable moderator through expression.moderators. There is no client role assignment. Reports capture text visible to the reporter at submission. Moderators can review that snapshot across audience and block boundaries, without a reporter field. A reporter or reported author cannot adjudicate that report. The first decision hides the content or dismisses the report and records the reviewer. This is a minimal queue, without appeals or a durable archive after target deletion.

## Test boundaries

Run the transactional expression.test.sql with the local Supabase database tests. The initial local pass used disposable PGlite with simulated auth.uid(), roles, storage tables and the SQL assertions outside the pgTAP wrapper. Headless Chrome exercised Next.js, Prisma and the database with synthetic identities and provider fixtures. The PGlite socket required serialized reads during the multi-user development run. A production-build smoke test used the normal pool. Full Supabase Auth, pgTAP, concurrent load and hosted rollout remain unverified.

### Feed media filters

Use `media=movie|tv|album|artist` with the main, following or member timeline. Visibility rules apply before the page limit. Keep the filter on older pages. A joined `community` is a separate timeline and cannot combine with media.
