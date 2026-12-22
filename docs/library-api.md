# Private cultural library

These operations require a verified cookie session or bearer token and a completed profile. Requests use the [v1 envelope](api.md). All IDs are Nerdo UUIDs. Never send an owner ID. Private reviews and lists stay with the member. Other members see only the aggregate rating and vote count on a title.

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

Deleting a collection removes its memberships only. Favourites, watchlist status, ratings, diary entries and reviews remain independent.
