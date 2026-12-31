import { RouteProgress } from "@/components/route-progress";
import { initialTheme } from "@/lib/theme";
import { SessionProvider, Navigation } from "@/components/navigation";
import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import icon from "./icon.svg";
import { SiteFooter } from "@/components/site-footer";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Nerdo — Your taste, on record", template: "%s | Nerdo" },
  description:
    "Discover movies, TV shows and music, keep a viewing diary and explore your taste.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: initialTheme }} />
      </head>
      <body>
        <SessionProvider>
          <a
            href="#main"
            className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:border-2 focus:border-foreground focus:bg-surface focus:p-3 focus:font-bold focus:text-foreground"
          >
            Skip to content
          </a>
          <div className="mx-auto flex min-h-svh w-full max-w-7xl flex-col px-[clamp(0.75rem,4vw,1.25rem)] sm:px-10 lg:px-16">
            <header className="@container/masthead flex flex-wrap items-center justify-between gap-x-1 border-b border-foreground/20 pt-3 sm:gap-x-3 md:py-4">
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 font-display text-3xl @min-[21rem]/masthead:text-4xl font-bold tracking-[-0.08em]"
              >
                <Image
                  className="size-9 @min-[21rem]/masthead:size-11"
                  src={icon}
                  width={44}
                  height={44}
                  alt=""
                  unoptimized
                />
                <span className="@max-[17rem]/masthead:sr-only">nerdo</span>
              </Link>
              <RouteProgress />
              <Navigation />
            </header>
            <main
              id="main"
              tabIndex={-1}
              className="flex min-w-0 flex-1 flex-col justify-center py-6 sm:py-10"
            >
              {children}
            </main>
            <SiteFooter />
          </div>
        </SessionProvider>
      </body>
    </html>
  );
}
