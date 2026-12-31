"use client";
import Link from "next/link";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
export default function FeedError({ reset }: { reset: () => void }) {
  return (
    <section
      role="alert"
      className="mx-auto w-full max-w-lg space-y-4 border-t-2 border-foreground/20 py-8"
    >
      <h1 className="text-4xl">Feed unavailable</h1>
      <p className="leading-relaxed text-muted-foreground">
        We couldn’t load the member feed. Try again or browse Discover while you
        wait.
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={reset}>
          <RefreshCw aria-hidden size={16} /> Try again
        </Button>
        <Button variant="ghost" asChild>
          <Link href="/catalog">Explore Discover</Link>
        </Button>
      </div>
    </section>
  );
}
