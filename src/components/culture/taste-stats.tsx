import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { buildTastePortrait } from "@/modules/taste";

type Portrait = ReturnType<typeof buildTastePortrait>;

export function Activity({ portrait }: { portrait: Portrait }) {
  const links = [
    { view: "diary", label: "Diary logs", count: portrait.viewings },
    { view: "ratings", label: "Ratings", count: portrait.ratings },
    { view: "reviews", label: "Reviews", count: portrait.reviews },
    { view: "favourites", label: "Favourites", count: portrait.favourites },
  ];
  return (
    <nav
      aria-label="Explore your library"
      className="grid grid-cols-2 gap-y-4 border-b border-foreground/20 pb-5 sm:grid-cols-4 sm:gap-y-0 sm:divide-x sm:divide-foreground/20"
    >
      {links.map(({ view, label, count }) => (
        <Link
          key={view}
          href={"/library?view=" + view}
          prefetch={false}
          className="group flex min-h-11 min-w-0 flex-col items-center gap-1 rounded-lg px-2 py-1 text-center hover:bg-foreground/5"
        >
          <span className="max-w-full font-display text-3xl font-bold tracking-tight tabular-nums wrap-anywhere sm:text-5xl">
            {count}
          </span>
          <span className="inline-flex items-center gap-1 text-xs font-bold underline decoration-primary decoration-2 underline-offset-4 group-hover:decoration-foreground sm:text-sm">
            {label}
            <ArrowUpRight aria-hidden size={14} className="hidden sm:inline" />
          </span>
        </Link>
      ))}
    </nav>
  );
}

const kinds = [
  ["movie", "Movies"],
  ["tv", "TV shows"],
  ["album", "Albums"],
] as const;

function Ratings({ portrait }: { portrait: Portrait }) {
  const max = Math.max(1, ...portrait.histogram.map((r) => r.count));
  return (
    <section>
      <h2 className="text-3xl sm:text-4xl">Your ratings</h2>
      {portrait.average === null ? (
        <p className="mt-3 text-muted-foreground">
          Rate a movie, TV show or album to see your average and how often you
          give each score.
        </p>
      ) : (
        <>
          <p className="mt-2 text-sm text-muted-foreground">
            Average{" "}
            <strong className="text-foreground">
              {Number(portrait.average.toFixed(2))} / 5
            </strong>{" "}
            across {portrait.ratings}{" "}
            {portrait.ratings === 1 ? "rating" : "ratings"}
          </p>
          <ol
            aria-label="Titles by star rating"
            className="mt-4 grid grid-cols-10 gap-1 tabular-nums sm:gap-2"
          >
            {portrait.histogram.map(({ stars, count }) => (
              <li key={stars} className="min-w-0 text-center">
                <span className="sr-only">
                  {stars} stars, {count} titles
                </span>
                <div aria-hidden className="flex h-28 flex-col justify-end">
                  <span className="text-xs font-bold wrap-anywhere">
                    {count || ""}
                  </span>
                  <div
                    className="mt-1 min-h-[2px] rounded-t-sm bg-primary data-[empty=true]:bg-foreground/20"
                    data-empty={!count}
                    style={{ height: (80 * count) / max + "%" }}
                  />
                </div>
                <span aria-hidden className="text-xs text-muted-foreground">
                  {stars}
                </span>
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
}

function MediaTable({ portrait }: { portrait: Portrait }) {
  return (
    <section>
      <h2 className="text-3xl sm:text-4xl">By medium</h2>
      <table className="mt-3 w-full text-right text-sm tabular-nums">
        <caption className="sr-only">
          Distinct titles, diary logs and average ratings out of five
        </caption>
        <thead className="text-xs text-muted-foreground">
          <tr>
            <th scope="col" className="pb-1 text-left">
              Diary
            </th>
            <th scope="col">Titles</th>
            <th scope="col">Logs</th>
            <th scope="col">Avg / 5</th>
          </tr>
        </thead>
        <tbody>
          {kinds.map(([kind, label]) => {
            const group = portrait.media[kind];
            return (
              <tr key={kind} className="border-t border-foreground/15">
                <th scope="row" className="text-left">
                  <Link
                    className="inline-flex min-h-11 items-center gap-1 underline-offset-4 hover:underline"
                    prefetch={false}
                    href={"/library?view=diary&media=" + kind}
                  >
                    {label}
                    <ArrowUpRight size={14} aria-hidden />
                  </Link>
                </th>
                <td>{group.titles}</td>
                <td>{group.plays}</td>
                <td>
                  {group.ratings
                    ? Number((group.stars / group.ratings).toFixed(2))
                    : "—"}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}

export function ListeningAndViewing({ portrait }: { portrait: Portrait }) {
  return (
    <>
      <div className="grid items-start gap-8 md:grid-cols-2 lg:gap-14">
        <Ratings portrait={portrait} />
        <MediaTable portrait={portrait} />
      </div>
      {portrait.frequentGenres.length > 0 && (
        <section>
          <h2 className="text-3xl sm:text-4xl">Most logged genres</h2>
          <p className="mt-2 max-w-prose text-sm text-muted-foreground">
            Share of all diary logs, including repeats. One entry can include
            several genres.
          </p>
          <ol className="mt-4 grid gap-x-10 gap-y-3 md:grid-cols-2">
            {portrait.frequentGenres.map((g) => {
              const percent = (100 * g.plays) / portrait.viewings;
              return (
                <li key={g.id ?? "legacy:" + g.name} className="min-w-0">
                  <div className="flex items-baseline justify-between gap-2 text-sm">
                    <strong className="min-w-0 wrap-anywhere">{g.name}</strong>
                    <span className="shrink-0 text-muted-foreground tabular-nums">
                      {g.plays} {g.plays === 1 ? "log" : "logs"} ·{" "}
                      {percent < 1 ? "<1" : Math.round(percent)}%
                    </span>
                  </div>
                  <div
                    aria-hidden
                    className="mt-1.5 h-1.5 rounded-full bg-foreground/10"
                  >
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: percent + "%" }}
                    />
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      )}
    </>
  );
}
