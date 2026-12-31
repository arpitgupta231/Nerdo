"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Attribution } from "./attribution";

const sections = [
  [
    "Discover",
    ["Movies", "/catalog"],
    ["TV shows", "/catalog?kind=tv"],
    ["Artists", "/catalog?kind=artist"],
    ["Albums", "/catalog?kind=release-group"],
  ],
  [
    "Your space",
    ["My profile", "/profile"],
    ["Library", "/library"],
    ["Taste", "/taste"],
    ["Feed", "/feed"],
  ],
] as const;

export function SiteFooter() {
  const path = usePathname();
  const landing = path === "/";
  const memberArea =
    path.startsWith("/feed") ||
    path.startsWith("/communities/") ||
    path.startsWith("/profile");
  return (
    <footer className={landing ? "mt-9 sm:mt-20" : ""}>
      {landing && (
        <div className="grid items-start gap-5 border-t-2 py-6 sm:gap-8 sm:py-9 md:grid-cols-2">
          <div>
            <Link
              href="/"
              className="inline-block font-display text-[clamp(4.5rem,21vw,9rem)] leading-[0.85] font-bold tracking-[-0.095em] md:text-[11vw] xl:text-[9.5rem]"
            >
              nerdo
              <span className="text-primary" aria-hidden>
                .
              </span>
            </Link>
            <p className="mt-3 font-semibold">For the culturally curious.</p>
          </div>
          <nav aria-label="Footer" className="grid grid-cols-2 gap-5">
            {sections.map(([title, ...links]) => (
              <div key={title}>
                <h2 className="mb-2 font-sans text-xs tracking-[.12em] text-muted-foreground uppercase">
                  {title}
                </h2>
                {links.map(([label, href]) => (
                  <Link
                    key={href}
                    href={href}
                    className="flex min-h-11 w-fit items-center font-bold underline-offset-4 hover:underline"
                  >
                    {label}
                  </Link>
                ))}
              </div>
            ))}
          </nav>
        </div>
      )}
      {landing && <Attribution />}
      <div className="flex flex-wrap justify-between gap-2 border-t border-foreground/25 py-6 text-sm font-semibold text-muted-foreground max-sm:items-center max-sm:gap-y-1 max-sm:py-4">
        <span>© 2026 Nerdo</span>
        <nav
          aria-label="Policies and credits"
          className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1 max-sm:order-last max-sm:w-full max-sm:justify-between max-sm:gap-x-2"
        >
          <Link
            href="/privacy"
            className="inline-flex min-h-11 items-center hover:underline"
          >
            Privacy
          </Link>
          {memberArea && (
            <Link
              href="/profile/privacy"
              prefetch={false}
              className="inline-flex min-h-11 items-center hover:underline lg:hidden"
            >
              Privacy &amp; blocks
            </Link>
          )}
          <Link
            href="/terms"
            className="inline-flex min-h-11 items-center hover:underline"
          >
            Terms
          </Link>
          <Link
            href="/credits"
            className="inline-flex min-h-11 items-center hover:underline"
          >
            Credits
          </Link>
        </nav>
        {!landing && <span>For the culturally curious.</span>}
      </div>
    </footer>
  );
}
