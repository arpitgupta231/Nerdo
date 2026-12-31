"use client";
import Link from "next/link";
import { Button } from "@/components/ui/button";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <section role="alert" className="mx-auto max-w-md space-y-5 text-center">
      <h1 className="text-4xl">Couldn’t load this page.</h1>
      <p className="text-muted-foreground">
        Try loading it again. If the problem continues, you can return home and
        come back later.
      </p>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <Button onClick={() => reset()}>Try again</Button>
        <Button variant="ghost" asChild>
          <Link href="/">Go home</Link>
        </Button>
      </div>
    </section>
  );
}
