"use client";

import { useEffect, useOptimistic } from "react";

export function RouteProgress() {
  // React rolls this back on commit or interruption, including same-URL
  // transitions where a pathname or search-parameter effect would never run.
  const [pending, setPending] = useOptimistic(false);
  useEffect(() => {
    const begin = () => setPending(true);
    window.addEventListener("nerdo:navigate", begin);
    return () => window.removeEventListener("nerdo:navigate", begin);
  }, [setPending]);

  return (
    <div
      role="progressbar"
      aria-label="Loading page"
      data-pending={pending}
      className="route-progress pointer-events-none fixed inset-x-0 top-0 z-50 h-1 overflow-hidden bg-primary/20"
    />
  );
}
