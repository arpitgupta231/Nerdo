# Taste profiles

## Optional member portrait

Sharing starts off, independently of profile overview and matching. Taste shows the exact preview before opt-in and a stop button even when activity subsequently falls below the threshold. Leaving Feed deletes consent. The badge and `/u/[username]/taste` require a signed-in, onboarded participant, a participating owner, consent and no block either way. The owner goes to private Taste. Every read checks the current database snapshot. Already viewed content cannot be recalled.

Only distinct logged titles with positive private portrait weight qualify. Use the signed square of stars minus three (zero if unrated), multiply by 1.25 for a review, then add two for a favourite. Repeats add no weight. Omit media with fewer than three qualifying titles and require at least six remaining. The mix rounds distinct-title shares to whole percentages. A strict majority of weight selects Cinephile (movies), Series Explorer (TV) or Album Head (albums). Three supported media without a majority give Culture Omnivore. A tie with just two media gives no result. Sparse profiles show no badge, and their public URL returns the same unavailable state as revoked or blocked profiles.

Show at most one trait, in this order. Genre Loyalist requires one genre on at least five titles and two thirds of the mix. The Curator requires at least five favourites covering half the mix. Deep Cut Explorer requires at least six titles with fewer than five Nerdo ratings covering two thirds of the mix, plus three titles with ten or more ratings to avoid labelling everyone on a small catalogue.

Rank genres and creators by summed positive weights divided among distinct trimmed names per title and credit type, rounded to thousandths. Require three supporting titles, break ties by name then role and show up to three per list. Namesakes can combine. Only class, optional trait, percentages and labels reach the shared page. No examples, counts, individual signals, scores, IDs or private text are sent. The private portrait and matching algorithms are unchanged.

## Private API

GET /api/v1/taste requires a verified user with a completed profile. No query parameters are accepted. The data envelope contains version (1), ratings count, favourites count, total viewings, genres and directors. Each dimension is a descending list of name and signed score pairs. The API counts logged movies, TV shows and albums together in viewings. The web portrait uses the same activity with separate preference and frequency measures.

For each distinct title, a rating contributes twice the star value minus 5.5, a favourite adds four and the first three diary entries each add half a point. Unrated titles have zero rating contribution. All viewings count in the summary. Watchlist status, review text, provider votes and other users have no effect.

Divide each title score equally among its distinct genres and independently among its distinct directors. Round each share to thousandths before summing. Missing metadata contributes nothing to that axis. Break ties by ascending name in JavaScript string order. Example: a 4.5-star favourite seen twice contributes 8.5 points to its sole director and 4.25 each to two genres.

Recompute on read from the owner's current library and stored metadata. The [matching screen](discovery.md) can suggest positive genres privately. Matching compares only the genres each member explicitly chooses. It never compares private vectors. When available, each result includes an optional provider-scoped id. For example, tmdb:person:42 and tmdb:genre:42 are distinct. Repeated identities count once per title. For aliases, use the lexicographically smallest observed label. Equal scores and names sort by ID. The version 1 weights stay unchanged. Legacy names occupy a separate namespace and can still combine namesakes or split a person's history until refreshed.

## Private web portrait

The server rebuilds the portrait on read. One owner-scoped query aggregates the diary before joining current library entries by title ID. It includes titles with a rating, review, favourite or log. Watchlist and collection membership alone do not count. The query reads only the presence of a review. Review text, notes and earlier revisions never enter the model. Removing a rating or review updates the portrait without erasing independent logs.

The activity section counts distinct titles and every recorded viewing or listen, including intentional repeats. Ratings use one current score per title, including half stars. A genre’s frequency is the number of diary entries tagged with it divided by all diary entries. Each genre counts at most once per entry. Percentages may overlap because a title can have multiple genres. Missing credits can leave some entries unclassified. Only physical diary entries count, including before any approved backfill.

The web preference ranking uses explicit feedback so repeated consumption alone never creates a recommendation. For a rating, subtract three stars and multiply that difference by its absolute value. A five gives four points and a one gives minus four. A current review increases the magnitude of this rating contribution by 25% in either direction. A favourite adds two points. An unrated review counts toward activity only. This ranking is separate from the published v1 formula, which remains in use for matching suggestions.

Each title divides its weight independently among its distinct genres, directors, artists, release decades and original languages. Unknown credits are skipped. Artist labels are deduplicated by exact name within a title and may combine namesakes until provider IDs are available. Older catalogue records may lack language or artist metadata. The portrait shows up to four positive results per category. Each expands to reveal up to two supporting titles and one counterexample with their actual activity. Ties use title name then Nerdo ID. Distinct title counts never increase with repeat logs.

## Proposed backfill (requires separate approval)

Inventory missing references by provider, kind and external ID. Take a backup and dry-run a small sample on an isolated clone. Fetch exact title details in bounded, rate-limited batches. Verify the provider ID and kind and compare credit sets. Skip ambiguous, removed or conflicting titles. Never infer IDs by matching names across titles. Populate only missing references under the importer lock with a conditional update, leaving text arrays and member data intact. Checkpoint batches and compare counts, aliases and sample scores before continuing. Retain before-images for rollback. No hosted backfill runs as part of the migration.
