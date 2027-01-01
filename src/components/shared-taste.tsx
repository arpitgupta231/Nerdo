import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { SharedPortrait } from "@/modules/shared-taste";
import { memberProfilePath } from "@/modules/people-contract";

export function TasteBadge({
  handle,
  portrait,
}: {
  handle: string;
  portrait: SharedPortrait;
}) {
  return (
    <Link
      prefetch={false}
      href={memberProfilePath(handle) + "/taste"}
      className="mt-1 inline-flex min-h-11 max-w-full flex-wrap items-center gap-x-2 gap-y-1 rounded-lg py-1 text-sm font-bold hover:underline focus-visible:outline-2 focus-visible:outline-offset-2"
    >
      <span className="inline-flex items-center gap-1 rounded-full bg-primary px-3 py-1 text-primary-foreground">
        {portrait.primary}
        <ArrowUpRight size={15} aria-hidden />
      </span>
      {portrait.trait && (
        <span className="text-muted-foreground">{portrait.trait}</span>
      )}
      <span className="sr-only">View @{handle}’s taste</span>
    </Link>
  );
}

const names = { movie: "Films", tv: "TV shows", album: "Albums" };
export function SharedTaste({ portrait: p }: { portrait: SharedPortrait }) {
  return (
    <div className="min-w-0 space-y-6 wrap-anywhere">
      <div>
        <h2 className="text-4xl leading-tight sm:text-6xl">
          {p.primary}
          <span className="text-primary">.</span>
        </h2>
        {p.trait && <p className="mt-2 font-bold">{p.trait}</p>}
      </div>
      <section>
        <h3 className="font-bold">Media mix</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          Share of distinct, positively rated or favourited logs in supported
          categories.
        </p>
        <dl className="mt-4 space-y-3">
          {p.mix.map((m) => (
            <div
              key={m.kind}
              className="grid grid-cols-[5rem_1fr_3rem] items-center gap-2 text-sm font-bold"
            >
              <dt>{names[m.kind]}</dt>
              <dd className="col-span-2 flex items-center gap-2">
                <span className="h-2 grow overflow-hidden rounded-full bg-foreground/10">
                  <span
                    className="block h-full rounded-full bg-primary"
                    style={{ width: m.percent + "%" }}
                  />
                </span>
                <span className="w-12 text-right tabular-nums">
                  {m.percent}%
                </span>
              </dd>
            </div>
          ))}
        </dl>
      </section>
      <div className="grid gap-6 sm:grid-cols-2">
        {(
          [
            ["Top genres", p.genres],
            ["Top creators", p.creators],
          ] as const
        ).map(([heading, items]) => (
          <section key={heading} className="border-t border-foreground/25 pt-3">
            <h3 className="font-bold">{heading}</h3>
            {items.length ? (
              <ol className="mt-3 space-y-2">
                {items.map(({ name, axis }, i) => (
                  <li key={axis + name} className="flex items-baseline gap-3">
                    <span
                      aria-hidden
                      className="text-xs tabular-nums text-muted-foreground"
                    >
                      0{i + 1}
                    </span>
                    <span className="font-display text-xl font-bold">
                      {name}
                      {axis !== "genre" && (
                        <span className="ml-2 font-sans text-xs text-muted-foreground">
                          {axis}
                        </span>
                      )}
                    </span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mt-2 text-sm text-muted-foreground">
                No shared preferences yet.
              </p>
            )}
          </section>
        ))}
      </div>
      <details className="text-sm">
        <summary className="cursor-pointer py-3 font-bold underline underline-offset-4">
          How this portrait works
        </summary>
        <p>
          Each logged title counts once. Ratings above three add weight, lower
          ratings subtract it, reviews strengthen that signal and favourites add
          two points. Only positive totals count. Each group needs three titles
          and the portrait needs six overall.
        </p>
        <p className="mt-2">
          A majority of preference weight picks the class. With all three media
          and no majority, the class is Culture Omnivore. A tie between just two
          media stays private.
        </p>
        {p.trait && (
          <p className="mt-2">
            {p.trait === "Genre Loyalist"
              ? "Genre Loyalist means at least five titles and two thirds of the mix share a genre."
              : p.trait === "The Curator"
                ? "The Curator means at least five titles and half the mix are favourites."
                : "Deep Cut Explorer means at least six titles and two thirds of the mix have fewer than five Nerdo ratings, while at least three have ten or more."}
          </p>
        )}
      </details>
    </div>
  );
}
