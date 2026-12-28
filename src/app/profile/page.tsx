import { MemberFeed } from "@/components/feed";
import { readFeed } from "@/modules/feed";
import { feedQuery } from "@/modules/feed-contract";
import { destination, via } from "@/lib/return-route";
import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { ArrowUpRight, Pencil } from "lucide-react";
import { getViewer } from "@/modules/viewer";
import { AccountForm } from "@/components/account-form";
import { Monogram, Rule } from "@/components/ui/editorial";
import { quietInk } from "@/components/ui/editorial-styles";

export const metadata = { title: "My profile" };
export default async function Profile({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const target = destination(params.returnTo);
  const posts = params.view === "posts";
  const resume = target ?? (posts ? "/profile?view=posts" : undefined);
  const viewer = await getViewer();
  if (!viewer) redirect(via("/login", resume));
  const { profile } = viewer;
  if (!profile) redirect(via("/onboarding", resume));
  if (target) redirect(target);

  const parsed = feedQuery.safeParse({
    member: viewer.id,
    media: params.media,
    before: params.before,
    last: params.last,
  });
  if (posts && !parsed.success) notFound();
  const timeline =
    posts && parsed.success
      ? { query: parsed.data, data: await readFeed(viewer.id, parsed.data) }
      : null;
  const cultureLinks = [
    {
      href: "/library",
      title: "Library",
      description: "Your private diary, watchlist, ratings and collections",
    },
    {
      href: "/taste",
      title: "My taste",
      description: "Genres and directors drawn from titles in your library",
    },
    {
      href: "/communities",
      title: "Communities",
      description: "Join conversations and choose genres for taste matches",
    },
  ];

  return (
    <section className="mx-auto -mt-4 mb-auto w-full max-w-3xl wrap-anywhere sm:-mt-6">
      <header className="pb-5 sm:pb-7">
        <div className="flex items-start justify-between gap-2 sm:gap-5">
          <div className="flex min-w-0 items-start gap-3 sm:items-center sm:gap-5">
            <Monogram
              handle={profile.username}
              className="size-14 border border-foreground/15 text-2xl sm:size-24 sm:text-5xl"
            />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold tracking-[0.14em] text-muted-foreground uppercase">
                My profile
              </p>
              <h1 className="mt-1 text-3xl min-[390px]:text-4xl sm:text-6xl">
                {profile.display_name}
              </h1>
              <p className="mt-1.5 text-sm font-semibold text-muted-foreground sm:text-base">
                @{profile.username}
              </p>
            </div>
          </div>
          <Link
            href="/profile/edit"
            className={
              quietInk +
              " min-w-11 shrink-0 rounded-full border border-foreground/30 px-3 sm:px-4"
            }
          >
            <Pencil size={16} aria-hidden="true" />
            <span className="sr-only sm:not-sr-only">Edit profile</span>
          </Link>
        </div>
        {profile.bio && (
          <p className="mt-5 max-w-prose text-base leading-relaxed whitespace-pre-wrap text-foreground/90 sm:text-[17px]">
            {profile.bio}
          </p>
        )}
      </header>

      <Rule />

      <nav
        aria-label="Profile sections"
        className="flex gap-7 border-b border-foreground/20 font-bold"
      >
        {[
          ["Overview", "/profile"],
          ["Posts", "/profile?view=posts"],
        ].map(([label, href], i) => (
          <Link
            key={href}
            href={href}
            aria-current={Number(posts) === i ? "page" : undefined}
            className="inline-flex min-h-11 items-center border-b-[3px] border-transparent text-muted-foreground aria-[current]:border-primary aria-[current]:text-foreground"
          >
            {label}
          </Link>
        ))}
      </nav>
      {timeline ? (
        <MemberFeed
          personal
          data={timeline.data}
          query={timeline.query}
          handle={profile.username}
        />
      ) : (
        <>
          <nav aria-label="My culture" className="pt-7 pb-5">
            <h2 className="mb-2 text-3xl">Your space</h2>
            <ul className="divide-y divide-foreground/15 sm:grid sm:grid-cols-3 sm:divide-x sm:divide-y-0">
              {cultureLinks.map(({ href, title, description }) => (
                <li key={href} className="sm:px-5 sm:first:pl-0 sm:last:pr-0">
                  <Link
                    href={href}
                    className="group flex min-h-14 items-center justify-between gap-3 py-3.5 sm:items-start sm:py-2 transition-colors hover:bg-foreground/[0.03]"
                  >
                    <span className="min-w-0">
                      <span className="block font-display text-xl font-bold tracking-tight group-hover:underline group-hover:underline-offset-4">
                        {title}
                      </span>
                      <span className="mt-1 block text-sm text-muted-foreground">
                        {description}
                      </span>
                    </span>
                    <ArrowUpRight
                      size={18}
                      aria-hidden="true"
                      className="shrink-0 sm:mt-1 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-foreground"
                    />
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <Rule />

          <section aria-labelledby="account-heading" className="py-5">
            <h2
              id="account-heading"
              className="mb-3 text-xs font-bold tracking-[0.14em] text-muted-foreground uppercase"
            >
              Account
            </h2>
            <div className="divide-y divide-foreground/15">
              <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-muted-foreground">
                    Signed in as
                  </p>
                  <p className="font-semibold">
                    {viewer.email || "@" + profile.username}
                  </p>
                </div>
                <AccountForm
                  action="logout"
                  label="Log out"
                  fullWidth={false}
                />
              </div>
              <Link
                href="/spotify"
                prefetch={false}
                className="group flex min-h-14 items-center justify-between gap-4 py-3.5 transition-colors hover:bg-foreground/[0.03]"
              >
                <span className="min-w-0">
                  <span className="flex flex-wrap items-baseline gap-x-2">
                    <span className="font-display text-lg font-bold tracking-tight group-hover:underline group-hover:underline-offset-4">
                      Private Spotify
                    </span>
                    <span className="text-xs font-semibold text-muted-foreground">
                      Local preview
                    </span>
                  </span>
                  <span className="block text-sm text-muted-foreground">
                    Recently played on demand — not stored or added to Taste
                  </span>
                </span>
                <ArrowUpRight
                  size={18}
                  aria-hidden="true"
                  className="shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-foreground"
                />
              </Link>
            </div>
          </section>
        </>
      )}
    </section>
  );
}
