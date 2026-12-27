import Link from "next/link";
import { accent } from "@/components/ui/editorial-styles";
import { ArrowUpRight } from "lucide-react";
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
  return parts.join(" · ");
}

function TitleEvidence({ title }: { title: Example }) {
  const context = [
    title.kind === "tv" ? "TV" : title.kind === "movie" ? "Movie" : null,
    title.date?.match(/^\d{4}/)?.[0],
  ]
    .filter(Boolean)
    .join(", ");
  return (
    <>
      <Link
        className="font-bold underline decoration-1 underline-offset-4 hover:decoration-2"
        href={"/catalog/" + title.id}
      >
        {title.name}
        {context && " (" + context + ")"}
      </Link>
      <span className="text-muted-foreground"> — {actions(title)}</span>
    </>
  );
}

function Connections({
  heading,
  items,
  empty,
}: {
  heading: string;
  items: TasteInsight[];
  empty: string;
}) {
  return (
    <section className="min-w-0 border-t-2 pt-5">
      <h2 className="mb-5 text-3xl">{heading}</h2>
      {items.length ? (
        <ul className="divide-y-2">
          {items.map((item) => (
            <li
              className="min-w-0 space-y-2 py-4 first:pt-0 last:pb-0 wrap-anywhere"
              key={item.id ?? "legacy:" + item.name}
            >
              <h3 className="font-display text-xl font-bold">{item.name}</h3>
              <p className="text-sm">
                {item.supportingTitles === 1
                  ? "One title behind this connection:"
                  : `This shows up across ${item.supportingTitles} titles in your library. For example:`}
              </p>
              <ul className="space-y-1 text-sm">
                {item.examples.map((title) => (
                  <li key={title.id}>
                    <TitleEvidence title={title} />
                  </li>
                ))}
              </ul>
              {item.contrast && (
                <p className="text-sm">
                  <strong>A different reaction: </strong>
                  <TitleEvidence title={item.contrast} />
                </p>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted-foreground">{empty}</p>
      )}
    </section>
  );
}

function Introduction({ portrait }: { portrait: Portrait }) {
  if (portrait.titleCount === 1)
    return (
      <>
        One title is a starting point, not a verdict. Here’s what it tells us so
        far.
      </>
    );
  const genre = portrait.genres.find((item) => item.supportingTitles > 1);
  const director = portrait.directors.find((item) => item.supportingTitles > 1);
  const lead = genre ?? director;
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
          One genre they share: <strong>{lead.name}</strong>.
        </>
      ) : (
        <>
          Both list <strong>{lead.name}</strong> as a director.
        </>
      )}
    </>
  );
}
export function TastePortrait({
  username,
  portrait,
}: {
  username: string;
  portrait: Portrait;
}) {
  const { titleCount, genres, directors } = portrait;
  return (
    <article className="mx-auto mb-auto w-full max-w-4xl space-y-7">
      <header className="space-y-3">
        <p className="font-bold wrap-anywhere">@{username} · Only you</p>
        <h1 className="text-5xl sm:text-7xl">
          Your taste<span className="text-primary">.</span>
        </h1>
        {!!titleCount && (
          <p className="max-w-prose wrap-anywhere text-base">
            <Introduction portrait={portrait} />
          </p>
        )}
      </header>
      {titleCount === 0 ? (
        <section className="space-y-4 border-t-2 pt-6">
          <h2 className="text-3xl">What did you watch last?</h2>
          <p className="max-w-prose">
            Rate it, favourite it, or log a viewing. As your library grows,
            you’ll see which genres and directors keep turning up, and which
            titles connect them.
          </p>
          <Link className={accent} href="/catalog">
            Find a title <ArrowUpRight aria-hidden size={18} />
          </Link>
        </section>
      ) : (
        <>
          <div className="grid items-start gap-6 sm:grid-cols-2">
            <Connections
              heading="Genres in your library"
              items={genres}
              empty="No genre pattern to show yet. A title needs genre credits and a positive signal from your library to appear here."
            />
            <Connections
              heading="Directors in your library"
              items={directors}
              empty="No director pattern to show yet. A title needs a director credit and a positive signal from your library to appear here."
            />
          </div>
          <details className="border-t border-foreground/30 py-3">
            <summary className="-my-2 min-h-11 cursor-pointer py-2 font-bold">
              How Nerdo reads your library
            </summary>
            <p className="mt-2 max-w-prose text-sm">
              Higher ratings and favourites carry the most weight. Diary entries
              contribute a little, up to the first three per title; a viewing
              alone doesn’t mean you loved it. Lower ratings pull a connection
              down. Each title splits its contribution among its genres and
              separately among its directors.
            </p>
            <p className="mt-2 max-w-prose text-sm">
              Only connections with a positive balance appear. Your watchlist,
              review text and other people’s ratings aren’t used.
            </p>
          </details>
          <nav
            aria-label="Explore your library"
            className="flex flex-wrap gap-x-6 gap-y-1 border-t border-foreground/30 pt-2 [&_a]:inline-flex [&_a]:min-h-11 [&_a]:items-center text-sm font-bold"
          >
            <Link
              className="underline underline-offset-4"
              href="/library?view=ratings"
            >
              Your ratings ({portrait.ratings})
            </Link>
            <Link
              className="underline underline-offset-4"
              href="/library?view=favourites"
            >
              Favourites ({portrait.favourites})
            </Link>
            <Link
              className="underline underline-offset-4"
              href="/library?view=diary"
            >
              Diary ({portrait.viewings})
            </Link>
            <Link
              className="underline underline-offset-4"
              href="/communities#matches"
            >
              Choose genres for matching
            </Link>
          </nav>
        </>
      )}
    </article>
  );
}
