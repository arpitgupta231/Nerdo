import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { mbid } from "@/modules/music-contract";
import { MusicDetailPage } from "@/components/culture/music-details";

type Props = {
  params: Promise<{ kind: string; id: string }>;
  searchParams: Promise<{
    q?: string | string[];
    artist?: string | string[];
    release?: string | string[];
  }>;
};

export async function generateMetadata({ params }: Props) {
  const { kind } = await params;
  return { title: kind === "artist" ? "Artist details" : "Album details" };
}

export default async function Page({ params, searchParams }: Props) {
  const { kind: segment, id } = await params;
  const key = mbid.safeParse(id);
  if (!key.success || (segment !== "album" && segment !== "artist")) notFound();
  const kind = segment === "artist" ? "artist" : "release-group";
  const { q, artist, release } = await searchParams;
  const origin = segment === "album" ? mbid.safeParse(artist).data : undefined;
  const query = new URLSearchParams({ kind, source: "musicbrainz" });
  if (
    typeof q === "string" &&
    q.trim().length >= 2 &&
    q.length <= 100 &&
    !/\p{Cc}/u.test(q)
  )
    query.set("q", q.trim());
  const search = query.get("q") ?? undefined;
  const back = origin
    ? "/catalog/music/artist/" +
      origin +
      "?" +
      new URLSearchParams({
        release: key.data,
        ...(search ? { q: search } : {}),
      })
    : "/catalog?" + query;
  return (
    <article className="mx-auto -mt-3 mb-auto w-full max-w-4xl space-y-6 sm:-mt-8 sm:space-y-3">
      <Link
        prefetch={false}
        href={back}
        className="inline-flex min-h-11 items-center gap-2 font-bold underline-offset-4 hover:underline"
      >
        <ArrowLeft aria-hidden size={18} />
        {origin ? "Back to artist" : "Back to Discover"}
      </Link>
      <MusicDetailPage
        kind={kind}
        id={key.data}
        search={search}
        release={mbid.safeParse(release).data}
      />
    </article>
  );
}
