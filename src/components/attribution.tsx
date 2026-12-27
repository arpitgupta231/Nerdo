import Image from "next/image";
export function Attribution() {
  return (
    <section
      aria-label="Credits"
      className="flex flex-wrap items-center gap-x-6 gap-y-1 border-t border-foreground/25 py-4"
    >
      <h2 className="font-sans text-sm font-extrabold tracking-wider uppercase">
        Credits
      </h2>
      <a
        href="https://www.themoviedb.org/"
        aria-label="The Movie Database"
        className="inline-flex min-h-11 items-center"
      >
        <Image
          src="/tmdb.svg"
          width={98}
          height={13}
          className="h-auto"
          alt="TMDB"
          unoptimized
        />
      </a>
      <p className="text-sm font-medium text-foreground">
        This product uses the TMDB API but is not endorsed or certified by TMDB.
      </p>
    </section>
  );
}
