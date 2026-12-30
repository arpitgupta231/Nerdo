import Link from "next/link";

type FeedSection = "all" | "following" | "communities";

export function FeedSections({
  active,
  followingHref = "/feed?following=yes",
}: {
  active?: FeedSection;
  followingHref?: string;
}) {
  return (
    <nav
      aria-label="Feed sections"
      className="flex justify-between gap-3 sm:justify-start sm:gap-6"
    >
      {(
        [
          ["all", "All", "/feed"],
          ["following", "Following", followingHref],
          ["communities", "Communities", "/feed/communities"],
        ] as const
      ).map(([section, label, href]) => (
        <Link
          key={section}
          aria-current={active === section ? "page" : undefined}
          className="inline-flex min-h-11 items-center justify-center border-b-[3px] border-transparent px-1 text-sm font-bold text-muted-foreground hover:text-foreground aria-[current]:border-primary aria-[current]:text-foreground sm:min-h-14"
          href={href}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
