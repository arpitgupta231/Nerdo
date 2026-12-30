import { ApiError } from "@/lib/api/http";

// Limit each process independently. Never trust a client-provided IP.
export function slidingLimit(max: number, windowMs: number) {
  const starts: number[] = [];
  return () => {
    const now = Date.now();
    while (starts.length && starts[0] <= now - windowMs) starts.shift();
    if (starts.length >= max)
      throw new ApiError(
        429,
        "rate_limited",
        "Please retry shortly.",
        Math.max(1, Math.ceil((starts[0] + windowMs - now) / 1000)),
      );
    starts.push(now);
  };
}
