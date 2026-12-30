import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { Discography } from "@/components/culture/discography";
import { createMusicBrainz } from "@/providers/musicbrainz";

const id = (n: number) =>
  "10000000-0000-4000-8000-" + String(n).padStart(12, "0");
const row = (n: number, type = "Album", date = "2024") => ({
  id: id(n),
  title: "Release " + n,
  "primary-type": type,
  "first-release-date": date,
});

it("keeps the originating artist and encoded search on discography links", () => {
  const html = renderToStaticMarkup(
    createElement(Discography, {
      artist: id(1),
      search: "Salt & Sea",
      releases: [
        { id: id(2), title: "Low Tide", type: "Album", firstReleaseDate: null },
      ],
    }),
  );
  expect(html).toContain(
    "/catalog/music/album/" +
      id(2) +
      "?artist=" +
      id(1) +
      "&amp;q=Salt+%26+Sea",
  );
});

async function lookup(groups: unknown) {
  const request = vi.fn<typeof fetch>().mockResolvedValue(
    Response.json({
      id: id(1),
      name: "The Example",
      "release-groups": groups,
    }),
  );
  const artist = await createMusicBrainz(request).lookup("artist", id(1));
  expect(request).toHaveBeenCalledTimes(1);
  expect(String(request.mock.calls[0][0])).toBe(
    "https://musicbrainz.org/ws/2/artist/" +
      id(1) +
      "?fmt=json&inc=release-groups%2Burl-rels",
  );
  expect(artist.name).toBe("The Example");
  return artist.discography;
}

it("keeps distinct group identities, sorts by date and drops unsupported fields", async () => {
  const groups = await lookup([
    row(2, "EP", "unknown"),
    row(3, "Single", "2025-02"),
    row(4),
    row(4),
    { ...row(5), title: "Release 4", releases: [{}] },
    row(6, "Other"),
    { ...row(7), id: "bad" },
  ]);
  expect(groups?.map((g) => g.id)).toEqual([id(3), id(4), id(5), id(2)]);
  expect(groups?.at(-1)?.firstReleaseDate).toBeNull();
  expect(groups?.[2]).toEqual({
    id: id(5),
    title: "Release 4",
    type: "Album",
    firstReleaseDate: "2024",
  });
  const html = renderToStaticMarkup(
    createElement(Discography, { releases: groups ?? null }),
  );
  for (const label of ["Albums", "EPs", "Singles", "Year unknown"])
    expect(html).toContain(label);
  expect(html.match(/href="\/catalog\/music\/album\//g)).toHaveLength(4);
});

it("distinguishes empty selections from unavailable data without losing the artist", async () => {
  expect(await lookup([])).toEqual([]);
  expect(await lookup([row(3, "Broadcast")])).toEqual([]);
  for (const invalid of [undefined, {}, [{}], Array(26).fill(row(2))]) {
    expect(await lookup(invalid)).toBeNull();
  }
  for (const releases of [null, []]) {
    const html = renderToStaticMarkup(createElement(Discography, { releases }));
    expect(html).toContain('role="status"');
    expect(html).toContain(releases ? "No albums" : "unavailable");
    expect(html).not.toContain("href=");
  }
});

it("discloses additional albums locally with stable links", async () => {
  const releases = await lookup(
    Array.from({ length: 6 }, (_, i) => row(i + 2)),
  );
  const html = renderToStaticMarkup(
    createElement(Discography, { releases: releases ?? null }),
  );
  const [initial, more] = html.split(/<details(?:\s[^>]*)?>/);
  expect(initial.match(/href=/g)).toHaveLength(4);
  expect(more).toContain("More albums (2)");
  expect(more).toContain("/catalog/music/album/" + id(7));
});
