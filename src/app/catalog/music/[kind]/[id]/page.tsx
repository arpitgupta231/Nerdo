import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { mbid } from "@/modules/music-contract";
import { MusicDetailPage } from "@/components/culture/music-details";

type Props = {
  params: Promise<{ kind: string; id: string }>;
  searchParams: Promise<{ q?: string | string[] }>;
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
  const { q } = await searchParams;
  const query = new URLSearchParams({ kind });
  if (
    typeof q === "string" &&
    q.trim().length >= 2 &&
    q.length <= 100 &&
    !/\p{Cc}/u.test(q)
  )
    query.set("q", q.trim());
  return (
    <article className="mx-auto -mt-5 mb-auto w-full max-w-4xl space-y-3 sm:-mt-8">
      <Link
        prefetch={false}
        href={"/catalog?" + query}
        className="inline-flex min-h-11 items-center gap-2 font-bold underline-offset-4 hover:underline"
      >
        <ArrowLeft aria-hidden size={18} />
        Back to Discover
      </Link>
      <MusicDetailPage kind={kind} id={key.data} />
      <Link
        className="inline-flex min-h-11 items-center font-bold underline"
        href={"/feed?kind=" + segment + "&id=" + key.data}
      >
        Write a post
      </Link>
    </article>
  );
}
