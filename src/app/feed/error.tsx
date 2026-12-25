"use client";
import Link from "next/link";
import { Button } from "@/components/ui/button";
export default function FeedError({ reset }: { reset: () => void }) {
  return (
    <section role="alert" className="space-y-4">
      <h1 className="text-4xl">Feed unavailable</h1>
      <p>We couldn’t load the member feed. Please try again later.</p>
      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={reset}>Try again</Button>
        <Button variant="ghost" asChild>
          <Link href="/catalog">Explore Discover</Link>
        </Button>
      </div>
    </section>
  );
}
