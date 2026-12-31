"use client";

import { useEffect, useLayoutEffect, useOptimistic, useRef } from "react";

export function RouteProgress() {
  const bar = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const progress = bar.current;
    const header = progress?.closest("header");
    if (!progress || !header) return;

    // Follow the actual wrap point, including enlarged text. Keep the bar
    // visible at the viewport edge once the masthead scrolls out of view.
    let edge = 0;
    const position = () => {
      const top = Math.max(0, edge - window.scrollY) + "px";
      if (progress.style.top !== top) progress.style.top = top;
    };
    const measure = () => {
      const nav = header.querySelector("nav")?.getBoundingClientRect();
      const logo = header.querySelector("a")?.getBoundingClientRect();
      // Align the bar's lower edge with the start of the second row.
      const bottom =
        nav && logo && nav.top >= logo.bottom
          ? nav.top - parseFloat(getComputedStyle(progress).height)
          : header.getBoundingClientRect().bottom;
      edge = bottom + window.scrollY;
      position();
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(header);
    window.addEventListener("scroll", position, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", position);
    };
  }, []);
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
      ref={bar}
      role="progressbar"
      aria-label="Loading page"
      data-pending={pending}
      className="route-progress pointer-events-none fixed inset-x-0 top-0 z-50 h-1 overflow-hidden bg-primary/20"
    />
  );
}
