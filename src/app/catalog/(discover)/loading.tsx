export default function Loading() {
  return (
    <div data-route-loading="" role="status" className="mb-auto w-full">
      <span className="sr-only">Loading Discover…</span>
      <div aria-hidden="true" className="space-y-5 motion-safe:animate-pulse">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="h-12 w-48 rounded-md bg-foreground/10" />
          <div className="h-13 w-full rounded-full bg-foreground/10 lg:max-w-[52%]" />
        </div>
        <div className="h-24 border-y border-foreground/25 sm:h-14" />
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-5 [&>:nth-child(5)]:hidden lg:[&>:nth-child(5)]:block">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="space-y-2">
              <div className="aspect-[2/3] rounded-xl bg-foreground/10" />
              <div className="h-4 w-4/5 rounded bg-foreground/10" />
              <div className="h-3 w-1/2 rounded bg-foreground/10" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
