"use client";
import { Button } from "@/components/ui/button";
export default function FeedError({ reset }: { reset: () => void }) {
  return (
    <section role="alert" className="space-y-4">
      <h1 className="text-4xl">Feed unavailable</h1>
      <p>We couldn’t load the member feed. Please try again later.</p>
      <Button onClick={reset}>Try again</Button>
    </section>
  );
}
