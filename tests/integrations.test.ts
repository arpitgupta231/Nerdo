import { afterEach, expect, it, vi } from "vitest";
import { getSupabaseEnv } from "@/lib/env";
import { createTmdbClient } from "@/integrations/tmdb/client";
import { readImageConfiguration } from "@/integrations/tmdb/adapter";
import { z } from "zod";
afterEach(() => {
  vi.unstubAllEnvs();
});
it("accepts local development and rejects insecure remote URLs and privileged keys", () => {
  vi.stubEnv("SUPABASE_URL", "http://127.0.0.1:54321").stubEnv(
    "SUPABASE_PUBLISHABLE_KEY",
    "sb_publishable_example",
  );
  expect(getSupabaseEnv().url).toContain("127.0.0.1");
  vi.stubEnv("SUPABASE_URL", "http://example.org");
  expect(getSupabaseEnv).toThrow();
  vi.stubEnv("SUPABASE_URL", "https://example.org").stubEnv(
    "SUPABASE_PUBLISHABLE_KEY",
    "sb_secret_example",
  );
  expect(getSupabaseEnv).toThrow();
});
it("limits requests to the TMDB API and maps configuration", async () => {
  vi.stubEnv("TMDB_ACCESS_TOKEN", "test");
  const request = vi
    .fn<typeof fetch>()
    .mockResolvedValue(
      Response.json({ images: { secure_base_url: "https://example.org/" } }),
    );
  const client = createTmdbClient(request);
  await expect(client.get("../other", z.string())).rejects.toThrow();
  await expect(readImageConfiguration(client)).resolves.toEqual({
    baseUrl: "https://example.org/",
  });
  expect(request).toHaveBeenCalledTimes(1);
  expect(String(request.mock.calls[0][0])).toBe(
    "https://api.themoviedb.org/3/configuration",
  );
  expect(request.mock.calls[0][1]?.headers).toMatchObject({
    Authorization: "Bearer test",
  });
});
it("rejects malformed configuration and hides provider error bodies", async () => {
  vi.stubEnv("TMDB_ACCESS_TOKEN", "test");
  const client = createTmdbClient(
    vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json({}))
      .mockResolvedValueOnce(new Response("sensitive", { status: 429 })),
  );
  await expect(readImageConfiguration(client)).rejects.toThrow(
    "Invalid TMDB response",
  );
  await expect(readImageConfiguration(client)).rejects.toMatchObject({
    status: 429,
    code: "rate_limited",
    message:
      "Catalogue provider temporarily unavailable. Please retry shortly.",
    retryAfter: 1,
  });
});
