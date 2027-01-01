# Private cultural library

These operations require a verified cookie session or bearer token and a completed profile. Requests use the [v1 envelope](api.md). All IDs are Nerdo UUIDs. Never send an owner ID. Library records are owner-only. Eligible readers can see a shared review and rating through its [Feed post](expression.md#written-reviews).

## Review audience

The entry, shelf and album responses include `reviewAudience`. For a new review this is the suggested audience (`members` for a Feed participant, otherwise null). Show the choice before saving. Both PATCH endpoints accept `reviewAudience` with text. Use `members` for Feed, `followers` for one-way followers, or `community:<slug>` for a joined community. `private` saves a new review without creating a thread. Legacy `mutuals` keeps its original meaning. Rating-only saves never publish.

For an existing review the field reports the current post audience or null for an unlinked review. Edits preserve the audience by default. To change a linked review, send its displayed audience as `previousReviewAudience` together with `reviewAudience` and the review text. The transaction rolls back with 409 if the post was withdrawn or its audience changed. New-review saves cannot widen an existing audience. Only me reviews stay off the main Feed. The post reflects edits to text, rating and spoiler state. Clearing the review removes its post and replies without clearing independent Library data.

## Reads

- `GET /api/v1/library?id=<title UUID>` returns `entry` and `collections`. Each collection includes its ID, name and whether the title is included. Unrated titles have a null rating.
- `GET /api/v1/library?view=diary&page=1` returns `items`, `collections`, `page` and `pages`. Views include diary (default), ratings, reviews, favourites, watchlist, collections and collection. For collection, also send `collectionId`. Collections alone returns the list in `collections`. Membership indicators apply only to the single-title read.
- Each page has up to 20 items. Diary entries sort by watch date, then creation time. Collection entries sort by addition time. Other views sort by last change. All sorts are newest first with stable UUID ties. Each item has the catalogue title, current rating and review state, and nullable diaryId, date and note.

## Changes

Send JSON bodies, including on DELETE. A successful PATCH on the library returns the updated entry with the new aggregate average and ratingCount. Other writes return the affected diary or collection ID. A missing or inaccessible resource returns 404. Incomplete onboarding returns 403.

| Method | Under /api/v1/library | Body                                                                        |
| ------ | --------------------- | --------------------------------------------------------------------------- |
| PATCH  | root                  | Title id plus one or more changes to rating, review, favourite or watchlist |
| POST   | /diary                | Title id, date (YYYY-MM-DD), optional note up to 1,000 characters           |
| DELETE | /diary                | Diary entry id                                                              |
| POST   | /collections          | name, up to 80 characters                                                   |
| PATCH  | /collections          | Collection id and name                                                      |
| PUT    | /collections          | Collection id, titleId and included boolean                                 |
| DELETE | /collections          | Collection id                                                               |

Ratings are native values from 0.5 through 5 in half-star steps. Null clears a rating or review. Supply spoiler alongside review to change its warning. Reviews must contain 1–5,000 characters after trimming, subject to the API body-size limit. Clients must conceal spoiler text until the owner explicitly reveals it. A review belongs to a title, while repeat diary entries record individual viewings with optional notes. Diary dates accept the next UTC day to accommodate local time zones.

The owner can send `repeatOn` with written review text on either Library PATCH endpoint when `canRepeat` is true. A date uses the Diary date rules and confirms a new watch or listen after a previous log. Retries while labeled reuse that entry. Omit the field on routine edits. Null removes the label and keeps the Diary entry. Deleting the linked log clears the label. Deleting the review leaves the Diary intact. No historical review is labeled automatically.

Owner responses include `reviewRepeat` for the editor. A shared post exposes only `review.repeat` under its existing audience. Private saving never publishes the log or creates a post.

Deleting a collection removes its memberships only. Favourites, watchlist status, ratings, diary entries and reviews remain independent.

## Album ratings

Use `GET /api/v1/library/album?provider=itunes&id=1802175271` or supply `provider=musicbrainz` and a release-group UUID. The member must have completed onboarding. The response contains `target` (provider and id), the member's nullable `rating`, boolean `favourite`, the nullable `average` and `ratingCount`. No other member's entry or review is returned.

PATCH the same endpoint without query parameters. Send `source` with the original provider and id, the exact `target` from the read, and at least one of `rating`, `review`, `watchlist` or `favourite`. The fields are independent. The server resolves the identity independently. A stale target returns 409. A failed identity check cannot be used to change or clear a different vote. The [album identity rules](music.md#album-ratings) apply before the first import.

Album rows in the ratings and favourites lists use kind `album`. Opening their Nerdo UUID routes to the verified group or the original edition. Only the exact edition is rated when no edition-level crosswalk exists. No schema or policy changes are required.

Your own Profile overview displays up to three recently updated saved favourites from each of the film and album categories. All your favourites remain in Library; the profile shelves neither rank nor change your selection.
