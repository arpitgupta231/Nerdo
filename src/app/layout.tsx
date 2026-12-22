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
        <div className="mx-auto flex min-h-svh w-full max-w-7xl flex-col px-5 sm:px-10 lg:px-16">
          <header className="flex flex-wrap items-center justify-between gap-x-4 py-4 sm:py-6">
            <Link
              href="/"
              className="inline-flex items-center gap-2 font-display text-4xl font-bold tracking-[-0.08em]"
            >
              <Image src={icon} width={44} height={44} alt="" unoptimized />
              nerdo
            </Link>
            <nav
              aria-label="Explore"
              className="order-last flex w-full justify-center gap-6 pt-3 font-bold sm:order-none sm:w-auto sm:pt-0"
            >
              <Link
                className="py-3 underline-offset-4 hover:underline"
                href="/catalog"
              >
                Discover
              </Link>
              <Link
                className="py-3 underline-offset-4 hover:underline"
                href="/library"
              >
                Library
              </Link>
              <Link
                className="py-3 underline-offset-4 hover:underline"
                href="/taste"
              >
                Taste
              </Link>
            </nav>
            <Link
              className="inline-flex min-h-11 items-center font-bold underline-offset-4 hover:underline"
              href="/profile"
            >
              My profile
            </Link>
          </header>
          <main className="flex flex-1 flex-col justify-center py-8 sm:py-12">
            {children}
          </main>
          <footer className="flex flex-wrap justify-between gap-2 border-t border-foreground/25 py-6 text-sm font-semibold text-muted-foreground">
            <span>© 2026 Nerdo</span>
            <span>For the culturally curious.</span>
            <Attribution />
          </footer>
        </div>
      </body>
    </html>
  );
}
