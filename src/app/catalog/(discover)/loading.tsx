export default function Loading() {
  return (
    <div data-route-loading="" role="status" className="mb-auto w-full">
      <span className="sr-only">Loading Discover…</span>
      <div aria-hidden="true" className="space-y-5 motion-safe:animate-pulse">
        <div className="flex flex-wrap justify-between gap-4">
          <div className="h-12 w-48 rounded-md bg-foreground/10" />
          <div className="h-13 w-full max-w-lg rounded-full bg-foreground/10" />
        </div>
        <div className="h-24 border-y border-foreground/25 sm:h-14" />
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="aspect-[2/3] rounded-xl bg-foreground/10" />
          ))}
        </div>
      </div>
    </div>
  );
}
