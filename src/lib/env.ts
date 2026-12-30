import "server-only";
import { z } from "zod";

const supabase = z.object({
  url: z.url().refine((value) => {
    const u = new URL(value);
    return (
      (u.protocol === "https:" ||
        (u.protocol === "http:" &&
          ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname))) &&
      !u.username &&
      !u.password &&
      u.pathname === "/" &&
      !u.search &&
      !u.hash
    );
  }),
  key: z.string().regex(/^sb_publishable_[\w-]+$/),
});
export function getSupabaseEnv() {
  const parsed = supabase.safeParse({
    url: process.env.SUPABASE_URL,
    key: process.env.SUPABASE_PUBLISHABLE_KEY,
  });
  if (!parsed.success) throw new Error("Invalid Supabase configuration");
  return parsed.data;
}
export function getTmdbToken() {
  const parsed = z
    .string()
    .regex(/^\S+$/)
    .safeParse(
      process.env.TMDB_ACCESS_TOKEN ?? process.env.TMDB_READ_ACCESS_TOKEN,
    );
  if (!parsed.success) throw new Error("Invalid TMDB configuration");
  return parsed.data;
}

export class DatabaseConfigurationError extends Error {}

export function getDatabaseUrl() {
  const value = process.env.DATABASE_URL;
  if (value) {
    let url: URL;
    try {
      url = new URL(value);
    } catch {
      throw new DatabaseConfigurationError("Invalid database configuration");
    }
    const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    if (
      ["postgresql:", "postgres:"].includes(url.protocol) &&
      url.hostname &&
      (local || url.searchParams.get("sslmode") === "verify-full")
    )
      return value;
  }
  throw new DatabaseConfigurationError("Invalid database configuration");
}

export function getDatabasePoolMax() {
  const value = process.env.DATABASE_POOL_MAX ?? "4";
  // Limit each warm server process; deployments still need a global
  // connection budget. Never silently allow an unbounded pool.
  if (!/^[1-4]$/.test(value))
    throw new DatabaseConfigurationError("Invalid database pool limit");
  return Number(value);
}
