import { SessionProvider, Navigation } from "@/components/navigation";
import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import icon from "./icon.svg";
import { Attribution } from "@/components/attribution";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Nerdo — Your taste, your space", template: "%s | Nerdo" },
  description:
    "Discover films and TV, keep a viewing diary and explore your taste.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <SessionProvider>
          <a
            href="#main"
            className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:border-2 focus:border-foreground focus:bg-white focus:p-3 focus:font-bold focus:text-foreground"
          >
            Skip to content
          </a>
          <div className="mx-auto flex min-h-svh w-full max-w-7xl flex-col px-5 sm:px-10 lg:px-16">
            <header className="flex flex-wrap items-center justify-between gap-x-4 py-4 sm:py-6">
              <Link
                href="/"
                className="inline-flex items-center gap-2 font-display text-4xl font-bold tracking-[-0.08em]"
              >
                <Image src={icon} width={44} height={44} alt="" unoptimized />
                nerdo
              </Link>
              <Navigation />
            </header>
            <main
              id="main"
              tabIndex={-1}
              className="flex flex-1 flex-col justify-center py-8 sm:py-12"
            >
              {children}
            </main>
            <footer className="flex flex-wrap justify-between gap-2 border-t border-foreground/25 py-6 text-sm font-semibold text-muted-foreground">
              <span>© 2026 Nerdo</span>
              <span>For the culturally curious.</span>
              <Attribution />
            </footer>
          </div>
        </SessionProvider>
      </body>
    </html>
  );
}
