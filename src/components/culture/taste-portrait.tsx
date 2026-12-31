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
        className="inline-flex min-h-11 max-w-full items-center font-bold underline decoration-1 underline-offset-4 hover:decoration-2"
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
  empty,
}: {
  heading: string;
  items: TasteInsight[];
  empty: string;
}) {
  const mostTitles = Math.max(1, ...items.map((item) => item.supportingTitles));
  return (
    <section className="min-w-0">
      <h2 className="border-b-2 pb-4 text-3xl sm:pb-3 sm:text-4xl">
        {heading}
      </h2>
      {items.length ? (
        <ul className="divide-y divide-foreground/20">
          {items.map((item) => (
            <li
              className="min-w-0 space-y-1 py-5 last:pb-0 wrap-anywhere max-sm:space-y-2 max-sm:pt-6"
              key={item.id ?? "legacy:" + item.name}
            >
              <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                <h3 className="font-display text-2xl font-bold tracking-tight">
                  {item.name}
                </h3>
                <p className="text-sm font-bold text-muted-foreground tabular-nums">
                  {item.supportingTitles === 1
                    ? "1 title"
                    : item.supportingTitles + " titles"}
                </p>
              </div>
              <div
                aria-hidden
                className="my-3 h-1 overflow-hidden rounded-full bg-foreground/10"
              >
                <div
                  className="h-full rounded-full bg-primary"
                  style={{
                    width: (100 * item.supportingTitles) / mostTitles + "%",
                  }}
                />
              </div>
              {item.supportingTitles > item.examples.length && (
                <p className="pt-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Examples
                </p>
              )}
              <ul className="space-y-2 text-sm max-sm:space-y-3">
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
            </li>
          ))}
        </ul>
      ) : (
        <p className="pt-5 text-muted-foreground">{empty}</p>
      )}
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
          Both are in <strong>{lead.name}</strong>.
        </>
      ) : (
        <>
          Both list <strong>{lead.name}</strong> as a director.
        </>
      )}
    </>
  );
}
function Activity({ portrait }: { portrait: Portrait }) {
  const links = [
    { view: "ratings", label: "Ratings", count: portrait.ratings },
    { view: "favourites", label: "Favourites", count: portrait.favourites },
    { view: "diary", label: "Diary logs", count: portrait.viewings },
  ];
  return (
    <nav
      aria-label="Explore your library"
      className="grid grid-cols-3 divide-x divide-foreground/20 rounded-2xl bg-foreground/5 py-5"
    >
      {links.map(({ view, label, count }) => (
        <Link
          key={view}
          href={"/library?view=" + view}
          className="group flex min-w-0 flex-col items-center gap-1 rounded-lg hover:bg-foreground/5"
        >
          <span className="max-w-full font-display text-3xl font-bold tracking-tight tabular-nums wrap-anywhere sm:text-5xl">
            {count}
          </span>
          <span className="inline-flex items-center gap-1 text-xs font-bold underline decoration-primary decoration-2 underline-offset-4 group-hover:decoration-foreground sm:text-sm">
            {label}
            <ArrowUpRight
              aria-hidden
              size={14}
              className="hidden min-[375px]:inline"
            />
          </span>
        </Link>
      ))}
    </nav>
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
          className="inline-flex min-h-11 items-center border-b-[3px] border-transparent text-sm font-bold text-muted-foreground aria-[current]:border-primary aria-[current]:text-foreground"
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
}: {
  username: string;
  portrait: Portrait;
}) {
  const { titleCount, genres, directors } = portrait;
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
      {titleCount === 0 ? (
        <section className="space-y-5 border-l-4 border-primary bg-foreground/5 p-5 sm:space-y-4 sm:p-8">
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
          <Activity portrait={portrait} />
          <div className="grid items-start gap-10 sm:gap-8 md:grid-cols-2 lg:gap-14">
            <Connections
              heading="Genres"
              items={genres}
              empty="No genre pattern to show yet. Try rating a title with genre credits."
            />
            <Connections
              heading="Directors"
              items={directors}
              empty="No director pattern to show yet. Try rating a title with a director credit."
            />
          </div>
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
              Higher ratings and favourites carry the most weight. Diary entries
              contribute a little, up to the first three per title. A viewing
              alone doesn’t mean you loved it. Lower ratings pull a connection
              down. Each title splits its contribution among its genres and
              separately among its directors.
            </p>
            <p className="mt-2 max-w-prose text-sm">
              Only connections with a positive balance appear. Your watchlist,
              review text and other people’s ratings aren’t used.
            </p>
          </details>
          <aside className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-foreground/30 pt-4 max-sm:gap-y-4 max-sm:pt-6">
            <p className="max-w-md text-sm">
              Your taste stays private. You choose which genres to use for
              matching.
            </p>
            <Link className={accent} href="/taste?view=matching">
              Choose genres for matching <ArrowUpRight aria-hidden size={18} />
            </Link>
          </aside>
        </>
      )}
    </article>
  );
}
