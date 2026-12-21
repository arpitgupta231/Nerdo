import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import icon from "./icon.svg";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Nerdo — Your taste, your space", template: "%s | Nerdo" },
  description:
    "Create a Nerdo profile and write a little about the culture you love.",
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
          <header className="flex items-center justify-between py-6 sm:py-8">
            <Link
              href="/"
              className="inline-flex items-center gap-2 font-display text-4xl font-bold tracking-[-0.08em]"
            >
              <Image src={icon} width={44} height={44} alt="" unoptimized />
              nerdo
            </Link>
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
          </footer>
        </div>
      </body>
    </html>
  );
}
