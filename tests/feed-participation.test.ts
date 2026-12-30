import { afterEach, expect, it, vi } from "vitest";
import { enableFeedParticipation } from "@/lib/feed-participation";

afterEach(() => vi.unstubAllGlobals());

it("requires an explicit successful join response before continuing the first social write", async () => {
  const fetch = vi
    .fn()
    .mockResolvedValue(
      new Response(JSON.stringify({ data: { ok: true } }), { status: 200 }),
    );
  vi.stubGlobal("fetch", fetch);
  expect(await enableFeedParticipation()).toBe(true);
  expect(fetch).toHaveBeenCalledWith("/api/v1/feed", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "join" }),
  });
});

it("fails closed when join is denied or the response is malformed", async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(new Response("{}", { status: 409 }))
    .mockResolvedValueOnce(new Response("{}", { status: 200 }));
  vi.stubGlobal("fetch", fetch);
  expect(await enableFeedParticipation()).toBe(false);
  expect(await enableFeedParticipation()).toBe(false);
});
