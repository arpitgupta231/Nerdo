import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function Home() {
  return (
    <div className="grid items-center gap-8 md:grid-cols-2 md:gap-0">
      <section className="text-center md:text-left">
        <h1 className="text-[clamp(3.25rem,12vw,5.5rem)] leading-[0.98] md:text-[clamp(3.25rem,7.4vw,6.5rem)]">
          Your taste,
          <br />
          your{" "}
          <span className="relative inline-block">
            space
            <svg
              aria-hidden="true"
              viewBox="0 0 250 22"
              className="absolute -bottom-[.22em] left-0 w-full fill-primary"
            >
              <path d="M2 13Q127 -8 249 8L247 13Q137 9 7 22Z" />
            </svg>
          </span>
          .
        </h1>
        <p className="mx-auto mt-9 max-w-md text-lg leading-relaxed font-medium text-muted-foreground md:mx-0 lg:text-xl">
          From comfort films to one-season wonders, keep a diary of what you
          watch and find out what makes a favourite.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3 md:justify-start">
          <Button asChild size="lg">
            <Link href="/catalog">
              Explore titles <ArrowUpRight aria-hidden="true" />
            </Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href="/signup">Join Nerdo</Link>
          </Button>
          <Button variant="ghost" asChild>
            <Link href="/login">Log in</Link>
          </Button>
        </div>
      </section>
      <Image
        src="/groove.svg"
        alt="A grinning vinyl record strutting in orange sneakers"
        width={580}
        height={540}
        className="mx-auto w-full max-w-sm md:max-w-none"
        unoptimized
        priority
      />
    </div>
  );
}
