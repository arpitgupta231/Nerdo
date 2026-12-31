import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { itunesId, itunesKind, itunesQuery } from "@/modules/itunes-contract";
import { ITunesDetailPage } from "@/components/culture/itunes-details";
import { geniusEnabled } from "@/providers/genius";

type Props = {
  params: Promise<{ kind: string; id: string }>;
  searchParams: Promise<{ q?: string | string[]; from?: string | string[] }>;
};

export async function generateMetadata({ params }: Props) {
  const { kind } = await params;
  return { title: kind === "artist" ? "Artist details" : "Album details" };
}

export default async function Page({ params, searchParams }: Props) {
  const route = await params;
  const kind = itunesKind.safeParse(route.kind).data;
  const id = itunesId.safeParse(route.id).data;
  if (!kind || !id) notFound();

  const query = await searchParams;
  const q = itunesQuery.safeParse(query.q).data;
  const from = (q && itunesKind.safeParse(query.from).data) || kind;
  const back = new URLSearchParams({
    kind: from === "artist" ? "artist" : "release-group",
  });
  if (q) back.set("q", q);
  return (
    <article className="mx-auto -mt-3 mb-auto w-full max-w-4xl space-y-6 sm:-mt-8 sm:space-y-3">
      <Link
        prefetch={false}
        href={"/catalog?" + back}
        className="inline-flex min-h-11 items-center gap-2 font-bold underline-offset-4 hover:underline"
      >
        <ArrowLeft aria-hidden size={18} />
        Back to Discover
      </Link>
      <ITunesDetailPage
        kind={kind}
        id={id}
        search={q ? { kind: from, q } : undefined}
        genius={kind === "artist" && geniusEnabled()}
      />
    </article>
  );
}
