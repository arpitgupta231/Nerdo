import { expect, it, vi } from "vitest";
import { createAppleCharts, albumChartURL } from "@/providers/apple-charts";
import { appleChart } from "@/modules/apple-charts-contract";
import { GET } from "@/app/api/v1/discover/charts/albums/route";
const row = {
  kind: "albums",
  id: "53",
  name: "Example album",
  artistName: "Example artist",
  url: "https://music.apple.com/us/album/example/53",
  artworkUrl100: "https://example.invalid/art",
};
const feed = (...results: unknown[]) =>
  Response.json({ feed: { country: "us", results } });
it("preserves provider order and rejects artwork and arbitrary links", async () => {
  const fetch = vi.fn(async () =>
    feed(row, {
      ...row,
      id: "42",
      url: "https://music.apple.com/us/album/example/42",
    }),
  );
  const charts = createAppleCharts(fetch);
  const result = await charts();
  expect(fetch).toHaveBeenCalledWith(
    albumChartURL,
    expect.objectContaining({ redirect: "error", cache: "no-store" }),
  );
  expect(result).toEqual({
    storefront: "US",
    albums: [
      {
        rank: 1,
        id: "53",
        name: row.name,
        artist: row.artistName,
        url: row.url,
      },
      {
        rank: 2,
        id: "42",
        name: row.name,
        artist: row.artistName,
        url: "https://music.apple.com/us/album/example/42",
      },
    ],
  });
  expect(JSON.stringify(result)).not.toContain("artwork");
  expect(
    appleChart.safeParse({
      ...result,
      albums: [{ ...result.albums[0], rank: 2 }],
    }).success,
  ).toBe(false);
});
it.each([
  "https://evil.invalid/us/album/example/53",
  "https://music.apple.com/us/album/example/54",
])("fails closed for invalid chart links", async (url) => {
  const fetch = vi.fn(async () => feed({ ...row, url }));
  const charts = createAppleCharts(fetch);
  await expect(charts()).rejects.toMatchObject({ status: 503 });
  await expect(charts()).rejects.toMatchObject({ status: 503 });
  expect(fetch).toHaveBeenCalledTimes(1);
});
it("checks the fixed query before calling any chart provider", async () => {
  expect(
    (
      await GET(
        new Request(
          "http://localhost/api/v1/discover/charts/albums?country=GB",
        ),
      )
    ).status,
  ).toBe(400);
});
