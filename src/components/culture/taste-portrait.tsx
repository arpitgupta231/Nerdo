import { Activity, ListeningAndViewing } from "./taste-stats";
import Link from "next/link";
import { accent } from "@/components/ui/editorial-styles";
import { ArrowUpRight, ChevronDown, LockKeyhole } from "lucide-react";
import type { buildTastePortrait, TasteInsight } from "@/modules/taste";

type Portrait = ReturnType<typeof buildTastePortrait>;
type Example = TasteInsight["examples"][number];

function actions(title: Example) {
  const parts: string[] = [];
  if (title.rating !== null) parts.push(`rated ${title.rating}/5`);
  if (title.favourite) parts.push("marked as a favourite");
  if (title.plays > 0)
    parts.push(
      title.plays === 1
        ? "logged once"
        : title.plays === 2
          ? "logged twice"
          : `logged ${title.plays} times`,
    );
  if (title.reviewed) parts.push("reviewed");
  return parts.join(" · ");
}

function TitleEvidence({ title }: { title: Example }) {
  const context = [
    title.kind === "album"
      ? "Album"
      : title.kind === "tv"
        ? "TV"
        : title.kind === "movie"
          ? "Movie"
          : null,
    title.date?.match(/^\d{4}/)?.[0],
  ]
    .filter(Boolean)
    .join(", ");
  return (
    <>
      <Link
        className="inline-flex min-h-11 max-w-full items-center font-bold underline decoration-1 underline-offset-4 hover:decoration-2"
        prefetch={false}
        href={"/catalog/" + title.id}
      >
        {title.name}
        {context && " (" + context + ")"}
      </Link>
      <span className="block text-muted-foreground">{actions(title)}</span>
    </>
  );
}

function Connections({
  heading,
  items,
}: {
  heading: string;
  items: TasteInsight[];
}) {
  return (
    <section className="min-w-0">
      <h2 className="border-b-2 pb-4 text-3xl sm:pb-3 sm:text-4xl">
        {heading}
      </h2>
      <ul className="divide-y divide-foreground/20">
        {items.map((item) => (
          <li
            className="min-w-0 py-1 wrap-anywhere"
            key={item.id ?? "legacy:" + item.name}
          >
            <details className="group">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-x-2 [&::-webkit-details-marker]:hidden">
                <span className="min-w-0 font-display text-xl font-bold tracking-tight group-hover:underline">
                  {item.name}
                </span>
                <span className="ml-auto shrink-0 text-sm font-bold text-muted-foreground tabular-nums">
                  {item.supportingTitles === 1
                    ? "1 title"
                    : item.supportingTitles + " titles"}
                </span>
                <ChevronDown
                  aria-hidden
                  size={16}
                  className="shrink-0 transition-transform group-open:rotate-180"
                />
              </summary>
              {item.supportingTitles > item.examples.length && (
                <p className="pt-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Examples
                </p>
              )}
              <ul className="space-y-2 pb-3 text-sm">
                {item.examples.map((title) => (
                  <li key={title.id}>
                    <TitleEvidence title={title} />
                  </li>
                ))}
              </ul>
              {item.contrast && (
                <p className="mt-3 border-l-2 border-primary pl-3 text-sm">
                  <strong className="block">A different reaction</strong>
                  <TitleEvidence title={item.contrast} />
                </p>
              )}
            </details>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Introduction({ portrait }: { portrait: Portrait }) {
  if (portrait.titleCount === 1)
    return (
      <>
        One title is a starting point. Rate or log another to see what they
        share.
      </>
    );
  const genre = portrait.genres.find((item) => item.supportingTitles > 1);
  const [mostLogged, nextLogged] = portrait.frequentGenres;
  if (
    genre &&
    mostLogged &&
    mostLogged.plays > (nextLogged?.plays ?? 0) &&
    mostLogged.name !== genre.name &&
    genre === portrait.genres[0]
  ) {
    return (
      <>
        You log <strong>{mostLogged.name}</strong> most often. Your ratings and
        favourites put <strong>{genre.name}</strong> first across{" "}
        {genre.supportingTitles} titles.
      </>
    );
  }
  const director = portrait.directors.find((item) => item.supportingTitles > 1);
  const artist = portrait.artists.find((item) => item.supportingTitles > 1);
  const lead = genre ?? director ?? artist;
  if (!lead && portrait.repeated > 0)
    return (
      <>
        You logged{" "}
        <strong>
          {portrait.repeated} {portrait.repeated === 1 ? "title" : "titles"}
        </strong>{" "}
        more than once. Ratings and favourites show which ones stood out.
      </>
    );
  if (!lead)
    return (
      <>
        Your library has a few clues, but no recurring pattern stands out yet.
      </>
    );
  const [a, b] = lead.examples;
  if (!a || !b || a.name === b.name)
    return (
      <>
        <strong>{lead.name}</strong> keeps showing up across distinct titles in
        your library.
      </>
    );
  const pair = (
    <>
      <cite>{a.name}</cite> and <cite>{b.name}</cite>
    </>
  );
  const action =
    a.favourite && b.favourite ? (
      <>You marked both {pair} as favourites.</>
    ) : a.rating !== null &&
      a.rating >= 4 &&
      b.rating !== null &&
      b.rating >= 4 ? (
      <>You gave both {pair} at least four stars.</>
    ) : a.plays > 1 && b.plays > 1 ? (
      <>You logged both {pair} more than once.</>
    ) : (
      <>{pair} stand out in your library.</>
    );
  return (
    <>
      {action}{" "}
      {genre ? (
        <>
          Both are in <strong>{lead.name}</strong>.
        </>
      ) : (
        <>
          Both list <strong>{lead.name}</strong> as{" "}
          {artist === lead ? "an artist" : "a director"}.
        </>
      )}
    </>
  );
}
export function TasteSections({ active }: { active: "portrait" | "matching" }) {
  return (
    <nav
      aria-label="Taste sections"
      className="flex flex-wrap gap-x-6 gap-y-1 border-b border-foreground/25"
    >
      {(
        [
          ["portrait", "Taste portrait", "/taste"],
          ["matching", "Taste matching", "/taste?view=matching"],
        ] as const
      ).map(([section, label, href]) => (
        <Link
          key={section}
          href={href}
          prefetch={false}
          aria-current={active === section ? "page" : undefined}
          className="inline-flex min-h-11 items-center border-b-[3px] border-transparent text-sm font-bold text-muted-foreground hover:text-foreground aria-[current]:border-primary aria-[current]:text-foreground"
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}

export function TastePortrait({
  username,
  portrait,
  sharing,
}: {
  username: string;
  portrait: Portrait;
  sharing?: React.ReactNode;
}) {
  const { titleCount, genres, directors, artists, decades, languages } =
    portrait;
  return (
    <article className="mx-auto mb-auto w-full max-w-4xl space-y-8 sm:space-y-7">
      <header className="space-y-4 sm:space-y-3">
        <p className="flex items-center gap-2 text-sm font-bold wrap-anywhere">
          <LockKeyhole aria-hidden size={15} className="shrink-0" />@{username}{" "}
          · Only you
        </p>
        <h1 className="text-5xl sm:text-7xl">
          Your taste<span className="text-primary">.</span>
        </h1>
        {!!titleCount && (
          <p className="max-w-prose wrap-anywhere text-lg sm:text-xl">
            <Introduction portrait={portrait} />
          </p>
        )}
      </header>
      <TasteSections active="portrait" />
      {sharing}
      {titleCount === 0 ? (
        <section className="space-y-5 border-l-4 border-primary bg-foreground/5 p-5 sm:space-y-4 sm:p-8">
          <h2 className="text-3xl">What did you watch or play last?</h2>
          <p className="max-w-prose">
            Rate a movie, TV show or album, write a review or log it. As your
            library grows, you’ll see which genres, directors and artists keep
            turning up, and which titles connect them.
          </p>
          <Link className={accent} href="/catalog">
            Find a title <ArrowUpRight aria-hidden size={18} />
          </Link>
        </section>
      ) : (
        <>
          <Activity portrait={portrait} />
          <ListeningAndViewing portrait={portrait} />
          <section className="space-y-5 border-t-2 border-foreground pt-5">
            <header>
              <h2 className="text-4xl sm:text-5xl">
                What you love<span className="text-primary">.</span>
              </h2>
              <p className="mt-2 max-w-prose text-sm text-muted-foreground">
                {genres.length ||
                directors.length ||
                artists.length ||
                decades.length ||
                languages.length
                  ? "Ranked by your ratings and favourites. Open a row to see the titles behind it."
                  : "Rate a title or mark a favourite to reveal preferences. We use the credits and release details available in the catalogue."}
              </p>
            </header>
            <div className="grid items-start gap-10 sm:gap-8 md:grid-cols-2 lg:gap-14">
              {!!genres.length && (
                <Connections heading="Genres" items={genres} />
              )}
              {!!artists.length && (
                <Connections heading="Artists" items={artists} />
              )}
              {!!directors.length && (
                <Connections heading="Directors" items={directors} />
              )}
              {!!decades.length && (
                <Connections heading="Release decades" items={decades} />
              )}
              {!!languages.length && (
                <Connections heading="Original languages" items={languages} />
              )}
            </div>
            {!directors.length && genres.length > 0 && !artists.length && (
              <p className="text-sm text-muted-foreground">
                No director pattern to show yet. Only available credits count.
              </p>
            )}
          </section>
          <details className="group border-t border-foreground/30 py-4 sm:py-3">
            <summary className="-my-2 flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-lg px-2 py-2 font-bold hover:bg-foreground/5 [&::-webkit-details-marker]:hidden">
              How Nerdo reads your library
              <ChevronDown
                aria-hidden
                size={16}
                className="shrink-0 transition-transform group-open:rotate-180"
              />
            </summary>
            <p className="mt-2 max-w-prose text-sm">
              Each title counts once toward your preferences. A rating above
              three stars adds weight, a lower one pulls it down, and favourites
              give it a boost. Reviewing a rated title strengthens that reaction
              in either direction. Each title shares its weight among its
              credits in each category.
            </p>
            <p className="mt-2 max-w-prose text-sm">
              Diary logs count every watch and listen. Reviews without a rating
              count as activity only. Your review text stays private. Missing
              credits and unknown languages are skipped.
            </p>
          </details>
          <aside className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-foreground/30 pt-4 max-sm:gap-y-4 max-sm:pt-6">
            <p className="max-w-md text-sm">
              You choose which genres to use for matching.
            </p>
            <Link
              className={accent + " max-w-full text-center"}
              href="/taste?view=matching"
            >
              Choose genres for matching <ArrowUpRight aria-hidden size={18} />
            </Link>
          </aside>
        </>
      )}
    </article>
  );
}
