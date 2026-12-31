export function PostSkeletons({ count = 2 }: { count?: number }) {
  return (
    <div aria-hidden="true" className="motion-safe:animate-pulse">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="space-y-4 border-b border-foreground/15 py-5">
          <div className="flex items-center gap-3">
            <div className="size-9 rounded-full bg-foreground/10" />
            <div className="space-y-2">
              <div className="h-3 w-24 rounded bg-foreground/15" />
              <div className="h-2 w-40 rounded bg-foreground/10" />
            </div>
          </div>
          <div className="space-y-2 sm:ml-12">
            <div className="h-3 w-11/12 rounded bg-foreground/10" />
            <div className="h-3 w-2/3 rounded bg-foreground/10" />
            <div className="mt-5 h-5 w-28 rounded bg-foreground/10" />
          </div>
        </div>
      ))}
    </div>
  );
}
export function FeedLoading() {
  return (
    <div
      data-route-loading=""
      role="status"
      className="mx-auto -mt-4 mb-auto w-full max-w-3xl sm:-mt-6"
    >
      <span className="sr-only">Loading feed…</span>
      <div aria-hidden="true" className="motion-safe:animate-pulse">
        <div className="flex justify-between pb-5">
          <div className="h-11 w-28 rounded bg-foreground/10" />
          <div className="h-11 w-32 rounded-full bg-foreground/10" />
        </div>
        <div className="h-24 border-y border-foreground/15 sm:h-12" />
        <div className="my-4 h-14 rounded-xl bg-foreground/10" />
      </div>
      <PostSkeletons count={3} />
    </div>
  );
}
