import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { ArtistRelease } from "@/modules/music-contract";
import { OpeningDetails } from "./catalog-loading";

function ReleaseList({ items }: { items: ArtistRelease[] }) {
  return (
    <ul>
      {items.map(({ id, title, firstReleaseDate }) => (
        <li key={id} className="border-b border-foreground/15">
          <Link
            prefetch={false}
            href={"/catalog/music/album/" + id}
            className="group relative flex min-h-12 items-center gap-3 py-2 hover:bg-foreground/5"
          >
            <span className="w-12 shrink-0 text-sm font-semibold text-muted-foreground tabular-nums">
              {firstReleaseDate?.slice(0, 4) ?? (
                <>
                  <span aria-hidden>—</span>
                  <span className="sr-only">Year unknown</span>
                </>
              )}
            </span>
            <span className="min-w-0 flex-1 font-display text-lg font-bold tracking-tight group-hover:underline">
              {title}
            </span>
            <ArrowUpRight aria-hidden className="size-4 shrink-0" />
            <OpeningDetails />
          </Link>
        </li>
      ))}
    </ul>
  );
}

const categories = [
  ["Album", "Albums"],
  ["EP", "EPs"],
  ["Single", "Singles"],
] as const;
const preview = 4;

export function Discography({
  releases,
}: {
  releases: ArtistRelease[] | null;
}) {
  return (
    <section aria-labelledby="discography" className="border-t-2 pt-5">
      <h2 id="discography" className="text-3xl">
        Selected discography
      </h2>
      {!releases?.length ? (
        <p role="status" className="mt-2 text-muted-foreground">
          {releases === null
            ? "Discography unavailable from MusicBrainz."
            : "No albums, EPs or singles in this selection."}
        </p>
      ) : (
        <>
          <p className="mt-1 text-sm text-muted-foreground">
            Up to 25 release groups from MusicBrainz, grouped by type.
          </p>
          {categories.map(([type, label]) => {
            const items = releases.filter((item) => item.type === type);
            if (!items.length) return null;
            return (
              <section key={type} className="mt-6">
                <h3 className="flex items-center gap-2 border-b border-foreground pb-2 font-display text-xl font-bold">
                  <span
                    aria-hidden
                    className="size-2.5 rounded-full bg-primary"
                  />
                  {label}
                </h3>
                <ReleaseList items={items.slice(0, preview)} />
                {items.length > preview && (
                  <details>
                    <summary className="min-h-11 cursor-pointer py-3 text-sm font-bold underline-offset-4 hover:underline">
                      More {type === "EP" ? label : label.toLowerCase()} (
                      {items.length - preview})
                    </summary>
                    <ReleaseList items={items.slice(preview)} />
                  </details>
                )}
              </section>
            );
          })}
        </>
      )}
    </section>
  );
}
