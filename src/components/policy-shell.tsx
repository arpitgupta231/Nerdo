import type { ReactNode } from "react";
import Link from "next/link";

export const supportEmail = "supportnerdo@gmail.com";
export const supportName = "Arpit Gupta";

export function SupportContact() {
  return (
    <a
      className="font-bold underline underline-offset-4 wrap-anywhere"
      href={"mailto:" + supportEmail}
    >
      {supportEmail}
    </a>
  );
}

export function PolicyShell({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <article className="mx-auto mb-auto w-full max-w-3xl space-y-7 wrap-anywhere">
      <header className="border-b-2 pb-5">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-muted-foreground">
          Nerdo · feedback beta
        </p>
        <h1 className="mt-2 text-4xl sm:text-6xl">
          {title}
          <span className="text-primary">.</span>
        </h1>
        <p className="mt-3 text-sm text-muted-foreground">
          Last updated 30 December 2026
        </p>
      </header>
      <div className="space-y-6 leading-relaxed [&_h2]:mb-2 [&_h2]:text-2xl [&_ul]:list-disc [&_ul]:pl-6 [&_li]:mb-1 [&_a]:underline [&_a]:underline-offset-4">
        {children}
      </div>
      <nav
        aria-label="Policies"
        className="flex flex-wrap gap-x-5 gap-y-1 border-t pt-4 font-bold"
      >
        <Link
          href="/privacy"
          className="inline-flex min-h-11 items-center hover:underline"
        >
          Privacy
        </Link>
        <Link
          href="/terms"
          className="inline-flex min-h-11 items-center hover:underline"
        >
          Terms &amp; community guidelines
        </Link>
        <Link
          href="/credits"
          className="inline-flex min-h-11 items-center hover:underline"
        >
          Credits
        </Link>
      </nav>
    </article>
  );
}
