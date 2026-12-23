import { it, expect, vi, afterEach } from "vitest";
import { createMusicBrainz } from "@/providers/musicbrainz";
import { GET } from "@/app/api/v1/music/catalog/route";
const id = "a74b1b7f-71a5-4011-9441-d0b5e4122711";
const route = (q: string) =>
  GET(new Request("http://127.0.0.1/api/v1/music/catalog?" + q));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
it("rejects ambiguous or invalid requests before fetch", async () => {
  const f = vi.fn();
  vi.stubGlobal("fetch", f);
  for (const q of [
    "q=a",
    "q=ab&q=cd",
    "q=ab&limit=21",
    "id=no",
    "id=" + id + "&q=ab",
    "q=ab&extra=1",
  ])
    expect((await route("kind=artist&" + q)).status).toBe(400);
  expect(f).not.toHaveBeenCalled();
});
it("shares one budget and caches across route requests", async () => {
  vi.useFakeTimers();
  const f = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({ artists: [{ id, name: "Radiohead" }] }),
    )
    .mockResolvedValueOnce(
      Response.json({
        id,
        title: "OK Computer",
        "artist-credit": [{ name: "Radiohead" }],
      }),
    );
  vi.stubGlobal("fetch", f);
  const q = "kind=artist&q=Radiohead",
    d = "kind=release-group&id=" + id;
  const results = await Promise.all([route(q), route(q), route(d)]);
  expect(results.map((r) => r.status)).toEqual([200, 200, 503]);
  expect(await results[0].json()).toMatchObject({
    data: { items: [{ provider: "musicbrainz", id, name: "Radiohead" }] },
  });
  expect((await route(q)).status).toBe(200);
  vi.advanceTimersByTime(1000);
  expect(await (await route(d)).json()).toMatchObject({
    data: { item: { artistCredit: "Radiohead", name: "OK Computer" } },
  });
  expect(f).toHaveBeenCalledTimes(2);
  expect(f.mock.calls[1][0].href).toBe(
    "https://musicbrainz.org/ws/2/release-group/" +
      id +
      "?fmt=json&inc=artist-credits",
  );
});
it("expires and evicts successful searches", async () => {
  let t = 0;
  const f = vi.fn(async () => Response.json({ "release-groups": [] }));
  const api = createMusicBrainz(f, () => t);
  for (let i = 0; i < 130; i++) {
    await api.search("release-group", "query" + (i % 129), 10);
    t += 1000;
  }
  t += 300000;
  await api.search("release-group", "query0", 10);
  expect(f).toHaveBeenCalledTimes(131);
});
it.each([
  [404, "missing"],
  [429, "unavailable"],
  [200, "invalid"],
])("sanitizes provider status %i", async (status, reason) => {
  await expect(
    createMusicBrainz(async () => new Response("private", { status })).lookup(
      "artist",
      id,
    ),
  ).rejects.toMatchObject({ reason, message: reason });
});
it("holds the aggregate slot through one gateway retry", async () => {
  vi.useFakeTimers();
  const f = vi
    .fn()
    .mockResolvedValueOnce(new Response(null, { status: 504 }))
    .mockResolvedValueOnce(Response.json({ artists: [] }));
  const api = createMusicBrainz(f);
  const result = api.search("artist", "Radiohead", 10);
  await vi.advanceTimersByTimeAsync(1050);
  expect(f).toHaveBeenCalledTimes(1);
  await expect(api.lookup("artist", id)).rejects.toMatchObject({
    reason: "busy",
  });
  await vi.advanceTimersByTimeAsync(50);
  expect(await result).toEqual([]);
  expect(f).toHaveBeenCalledTimes(2);
  await expect(api.lookup("artist", id)).rejects.toMatchObject({
    reason: "busy",
  });
});
