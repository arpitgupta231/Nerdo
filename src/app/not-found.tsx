import Link from "next/link";
import { Disc3 } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <section className="mx-auto max-w-md space-y-5 text-center">
      <div
        aria-hidden
        className="flex items-center justify-center font-display text-7xl font-bold"
      >
        4
        <Disc3
          className="mx-1 size-16 fill-primary text-ink"
          strokeWidth={1.5}
        />
        4
      </div>
      <h1 className="text-4xl">Page not found.</h1>
      <p className="text-muted-foreground">
        Check the link or search Discover for a title, artist or community.
      </p>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <Button asChild>
          <Link href="/catalog">Open Discover</Link>
        </Button>
        <Button asChild variant="ghost">
          <Link href="/">Go home</Link>
        </Button>
      </div>
    </section>
  );
}
