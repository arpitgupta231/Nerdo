# Nerdo

Nerdo is a web app in development for discovering movies, TV shows and music. Keep a private record of what you watch and rate, see what shapes your taste and find people who share your interests.

## Discover and keep track

- **Discover** trending movies and TV shows, search for a title and explore its cast and directors. Search for artists and albums, browse discographies and open album tracklists.
- **Build your Library** with a watchlist, favourites and custom collections. Rate movies, TV shows and albums in half-star steps up to five stars. Write reviews and flag spoilers.
- **Keep a viewing diary** with a date and private note for each watch. Log a rewatch without replacing the first entry.
- **Explore your Taste portrait** to see which genres and directors stand out. The portrait shows the movies and shows behind each result and how your ratings, favourites and diary entries contributed.

Choose a light or dark theme, or follow your device settings.

## Connect on your terms

The opt-in **Feed** lets you follow members, reply to posts and leave hearts. Write a text post or tag one movie, TV show, artist or album. Standalone posts default to **Only me**. Choose **Mutuals** for people you follow who follow you back, or **Members** for everyone in the Feed.

For Feed participants, **Post** saves a written review to the Library and shows it as a tagged post in the main Feed and under **Profile → Posts**. Choose **Members** or **Mutuals** to share, or select **Only me** and **Save privately** to keep it off the main Feed. Your rating appears with the review. A rating alone never creates a post. Existing private reviews stay private.

Join a **Community** to see posts that other participants have shared with Members and tagged for that topic. You can report posts and replies. Blocking someone removes follows in both directions and hides each person’s posts, replies and reactions from the other.

Turn on **Taste matching** by choosing one to five genres. Matches show the genres you picked in common. Your Library, diary and Taste portrait stay private. Turning matching off clears your picks.

## Architecture and data sources

Next.js App Router serves the web interface and versioned API. Supabase provides authentication and PostgreSQL. The server verifies identity and uses Prisma transactions with row-level security for member data. Email sign-in is supported. Google OAuth appears when Supabase reports the provider enabled. Hosted Google sign-in has yet to be verified end to end.

TMDB supplies movie and TV metadata. Music search defaults to the US iTunes Store, with MusicBrainz as an alternative. Wikidata can supply descriptions and links between catalogues. The optional [Upstash Redis cache](docs/music-cache.md) stores public music catalogue results. It has been verified on Preview and is not yet enabled in production.

## Documentation

- [Product vision and roadmap](docs/product.md)
- [Catalogue](docs/catalog-api.md), [music](docs/music.md), [Library](docs/library-api.md) and [Taste](docs/taste.md)
- [Feed and privacy](docs/expression.md) and [communities and matching](docs/discovery.md)
- [Architecture](docs/architecture.md), [database](docs/database.md), [integrations](docs/integrations.md) and [security](docs/security.md)
- [API conventions](docs/api.md) and [OpenAPI specification](public/openapi.json)
- [Development workflow](docs/development.md) and [contributor instructions](AGENTS.md)

## Checks

The [Foundation workflow](.github/workflows/ci.yml) covers formatting, linting, type checking, tests, the production build and database checks. See [release evidence and manual QA](docs/qa/release.md) for deployment checks.

## Credits

[![TMDB](public/tmdb.svg)](https://www.themoviedb.org/)

This product uses the TMDB API but is not endorsed or certified by TMDB.
