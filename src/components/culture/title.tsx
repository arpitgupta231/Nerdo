import Link from "next/link";
import Image from "next/image";
import { Clapperboard, Star, Disc3 } from "lucide-react";
import type { LibraryRow } from "@/modules/library-types";
import type { CatalogTitle } from "@/modules/catalog-contract";
import { Button } from "@/components/ui/button";

export function Poster({ title }: { title: LibraryRow["title"] }) {
  return (
    <div className="relative grid aspect-[2/3] place-items-center overflow-hidden rounded-xl bg-surface text-muted-foreground shadow-sm ring-1 ring-foreground/15 transition-shadow group-hover:ring-primary group-focus-visible:ring-primary">
      {title.kind === "album" ? (
        <Disc3 aria-hidden size={40} />
      ) : title.poster ? (
        <Image
          src={title.poster}
          alt=""
          unoptimized
          fill
          className="object-cover motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:scale-[1.035]"
        />
      ) : (
        <div className="flex flex-col items-center gap-3 px-2 text-center">
          <Clapperboard aria-hidden size={32} />
          <span className="text-xs font-semibold">No poster</span>
        </div>
      )}
    </div>
  );
}

export function Meta({
  title,
  labelAverage = false,
}: {
  title: CatalogTitle | LibraryRow["title"];
  labelAverage?: boolean;
}) {
  return (
    <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-muted-foreground">
      {title.kind === "album" ? "Album" : title.kind === "tv" ? "TV" : "Movie"}
      {"classification" in title &&
        title.classification === "anime" &&
        " · Anime"}
      {title.date && " · " + title.date.slice(0, 4)}
      {title.average !== null && (
        <span className="inline-flex items-center gap-1" title="Nerdo average">
          {labelAverage && "Nerdo average"}
          <Star size={15} className="fill-primary" aria-hidden />
          <span className="sr-only">Nerdo rating </span>
          {title.average.toFixed(1)}
        </span>
      )}
    </p>
  );
}
export function Pager({
  page,
  pages,
  href,
}: {
  page: number;
  pages: number;
  href: (page: number) => string;
}) {
  if (page > 1 && page > pages) {
    return (
      <nav aria-label="Pagination" className="mt-10 text-center">
        <Button size="sm" variant="outline" asChild>
          <Link href={href(1)}>Back to first page</Link>
        </Button>
      </nav>
    );
  }
  if (pages <= 1) return null;
  return (
    <nav
      aria-label="Pagination"
      className="mt-10 flex flex-wrap items-center justify-center gap-3"
    >
      {page > 1 && (
        <Button size="sm" variant="outline" asChild>
          <Link href={href(page - 1)}>Previous</Link>
        </Button>
      )}
      <span className="text-sm font-semibold">
        {page} of {pages}
      </span>
      {page < pages && (
        <Button size="sm" variant="outline" asChild>
          <Link href={href(page + 1)}>Next</Link>
        </Button>
      )}
    </nav>
  );
}
export const pill =
  "inline-flex items-center justify-center rounded-full px-4 min-h-11 font-bold text-sm border-2 border-foreground/25 hover:border-foreground aria-[current=page]:bg-foreground aria-[current=page]:text-background";
