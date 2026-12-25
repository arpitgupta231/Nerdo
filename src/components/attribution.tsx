import Image from "next/image";
export function Attribution() {
  return (
    <section
      aria-label="Credits"
      className="flex max-w-md flex-wrap items-center gap-2 text-xs"
    >
      <a
        href="https://www.themoviedb.org/"
        aria-label="The Movie Database"
        className="inline-flex min-h-11 items-center"
      >
        <Image src="/tmdb.svg" width={98} height={13} alt="TMDB" unoptimized />
      </a>
      <span>
        This product uses the TMDB API but is not endorsed or certified by TMDB.
      </span>
    </section>
  );
}
