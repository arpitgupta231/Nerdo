"use client";
import { Button } from "@/components/ui/button";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <section className="space-y-5 text-center">
      <h1 className="text-4xl">Couldn’t load this page.</h1>
      <Button onClick={() => reset()}>Try again</Button>
    </section>
  );
}
