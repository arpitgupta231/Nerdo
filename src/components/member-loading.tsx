export function MemberLoading({ page }: { page: "taste" | "communities" }) {
  return (
    <div
      data-route-loading=""
      role="status"
      className="mx-auto mb-auto w-full max-w-4xl"
    >
      <span className="sr-only">
        Loading {page === "taste" ? "your taste" : "communities"}…
      </span>
      <div aria-hidden="true" className="space-y-7 motion-safe:animate-pulse">
        <div className="h-12 w-2/3 max-w-xs rounded-md bg-foreground/10" />
        {page === "taste" && (
          <div className="h-24 rounded-xl bg-foreground/10" />
        )}
        <div className="grid gap-8 md:grid-cols-2">
          {[0, 1].map((column) => (
            <div
              key={column}
              className="space-y-5 border-t-2 border-foreground/25 pt-5"
            >
              <div className="h-8 w-1/2 rounded-md bg-foreground/10" />
              <div className="h-5 w-full rounded-md bg-foreground/10" />
              <div className="h-5 w-3/4 rounded-md bg-foreground/10" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
