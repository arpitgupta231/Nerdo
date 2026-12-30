import { beforeEach, it, expect, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { GET, PATCH } from "@/app/api/v1/library/album/route";
import { AlbumStars } from "@/components/culture/album-rating";
import { ApiError } from "@/lib/api/http";

const mocks = vi.hoisted(() => ({
  identity: vi.fn(),
  profile: vi.fn(),
  findAlbum: vi.fn(),
  importAlbum: vi.fn(),
  lookupMusic: vi.fn(),
  readITunesCatalog: vi.fn(),
  albumEvidence: vi.fn(),
  updateEntry: vi.fn(),
  albumRating: vi.fn(),
}));
vi.mock("@/lib/supabase/client", () => ({ identity: mocks.identity }));
vi.mock("@/lib/database", () => ({
  findAlbum: mocks.findAlbum,
  importAlbum: mocks.importAlbum,
  asViewer: (id: string, work: (db: object) => unknown) =>
    work({ id, profile: { findUnique: mocks.profile } }),
}));
vi.mock("@/modules/library-repository", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/modules/library-repository")>()),
  albumRating: mocks.albumRating,
  updateEntry: mocks.updateEntry,
}));
vi.mock("@/modules/music-catalog", () => ({ lookupMusic: mocks.lookupMusic }));
vi.mock("@/modules/itunes-catalog", () => ({
  readITunesCatalog: mocks.readITunesCatalog,
}));
vi.mock("@/providers/catalog-wikidata", () => ({
  albumEvidence: mocks.albumEvidence,
}));
const source = { provider: "itunes", id: "1802175271" } as const;
const group = {
  provider: "musicbrainz",
  id: "db94bd3e-0198-4d07-a606-7b618610d4a8",
} as const;
const id = "73bf5133-d8af-44d8-a96c-42291e561cb8";
const path = "http://localhost/api/v1/library/album";
function patch(payload: object) {
  return PATCH(
    new Request(path, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),
  );
}
const get = () => GET(new Request(path + "?provider=itunes&id=" + source.id));
beforeEach(() => {
  vi.resetAllMocks();
  mocks.identity.mockResolvedValue({ user: { id: "member" } });
  mocks.profile.mockResolvedValue({ id: "member" });
  mocks.albumEvidence.mockResolvedValue({ scope: "edition" });
  mocks.readITunesCatalog.mockResolvedValue({
    item: { ...source, kind: "album", name: "MUSIC" },
  });
  mocks.importAlbum.mockImplementation(async (target) => ({ id, target }));
  mocks.updateEntry.mockResolvedValue({
    rating: 4.5,
    average: 4,
    ratingCount: 2,
    favourite: false,
    review: "private",
  });
});

it("creates only a server-confirmed edition and limits output to the member rating and aggregates", async () => {
  const initial = await get();
  expect((await initial.json()).data).toEqual({
    target: source,
    rating: null,
    favourite: false,
    average: null,
    ratingCount: 0,
  });
  expect(mocks.importAlbum).not.toHaveBeenCalled();
  const r = await patch({ source, target: source, rating: 4.5 });
  expect((await r.json()).data).toEqual({
    target: source,
    rating: 4.5,
    favourite: false,
    average: 4,
    ratingCount: 2,
  });
  expect(mocks.importAlbum).toHaveBeenCalledWith(
    source,
    "Album edition 1802175271",
  );
  expect(mocks.updateEntry).toHaveBeenCalledWith(
    expect.objectContaining({ id: "member" }),
    { id, rating: 4.5 },
  );
});
it("uses one group for verified Apple and MusicBrainz visits, including clear", async () => {
  mocks.albumEvidence.mockResolvedValue({
    scope: "group",
    releaseId: id,
    id: group.id,
    itemId: "Q123",
  });
  mocks.lookupMusic.mockResolvedValue({
    ...group,
    kind: "release-group",
    edition: { id },
    name: "Example",
    wikidataId: "Q123",
  });
  expect((await patch({ source, target: group, rating: 4.5 })).status).toBe(
    200,
  );
  expect(mocks.importAlbum).toHaveBeenCalledWith(group, "Example", source.id);
  mocks.findAlbum.mockResolvedValue({ id, target: group });
  for (const origin of [source, group])
    expect(
      (await patch({ source: origin, target: group, rating: null })).status,
    ).toBe(200);
  expect(mocks.updateEntry).toHaveBeenLastCalledWith(expect.anything(), {
    id,
    rating: null,
  });
  expect(mocks.importAlbum).toHaveBeenCalledOnce();
});
it("prevents stale or conflicting links from exposing, clearing or retargeting a rating", async () => {
  mocks.albumEvidence.mockResolvedValue({
    scope: "group",
    releaseId: id,
    id: group.id,
    itemId: "Q123",
  });
  mocks.lookupMusic.mockResolvedValue({
    ...group,
    kind: "release-group",
    edition: { id },
    wikidataId: "Q124",
  });
  expect((await get()).status).toBe(409);
  expect((await patch({ source, target: group, rating: null })).status).toBe(
    409,
  );
  mocks.findAlbum.mockResolvedValue({ id, target: group });
  expect(
    (await patch({ source, target: { ...group, id }, rating: 2 })).status,
  ).toBe(409);
  expect(mocks.albumRating).not.toHaveBeenCalled();
  expect(mocks.updateEntry).not.toHaveBeenCalled();
});
it("does not create a fallback identity on an outage or a mismatched store item", async () => {
  mocks.albumEvidence.mockResolvedValueOnce(null);
  expect((await get()).status).toBe(503);
  mocks.readITunesCatalog.mockResolvedValue({
    item: { kind: "album", id: "22" },
  });
  expect((await patch({ source, target: source, rating: 4 })).status).toBe(503);
  expect(mocks.importAlbum).not.toHaveBeenCalled();
});
it("requires authentication, onboarding, valid IDs and half steps", async () => {
  for (const rating of [0, 1.2, 5.5, "3"])
    expect((await patch({ source, target: source, rating })).status).toBe(400);
  expect(
    (await patch({ source, target: source, rating: 4, userId: id })).status,
  ).toBe(400);
  expect(
    (await GET(new Request(path + "?provider=itunes&id=" + id))).status,
  ).toBe(400);
  mocks.identity.mockRejectedValueOnce(
    new ApiError(401, "unauthorized", "Sign in"),
  );
  expect((await get()).status).toBe(401);
  mocks.profile.mockResolvedValue(null);
  expect((await patch({ source, target: source, rating: 4 })).status).toBe(403);
  expect(mocks.findAlbum).not.toHaveBeenCalled();
});
it("reuses all ten accessible half steps with edit, clear and average", () => {
  const html = renderToStaticMarkup(
    createElement(AlbumStars, {
      source,
      initial: {
        target: source,
        rating: 4.5,
        favourite: true,
        average: 4,
        ratingCount: 2,
      },
    }),
  );
  expect(html.match(/type="radio"/g)).toHaveLength(10);
  expect(html).toContain('aria-label="4.5 out of 5 stars"');
  expect(html).toContain("Clear rating");
  expect(html).toContain("2 ratings");
  expect(html).toContain("Rate this edition");
  expect(html).toContain("Favourite");
  expect(html).toContain('aria-pressed="true"');
});

it("keeps the 30-track and 35-track Playboi Carti editions separate across members and reloads", async () => {
  const deluxe = { provider: "itunes", id: "1804427542" } as const;
  const fixtures = [
    { ...source, kind: "album", name: "MUSIC", trackCount: 30 },
    {
      ...deluxe,
      kind: "album",
      name: "MUSIC \u2013 SORRY 4 DA WAIT",
      trackCount: 35,
    },
  ];
  const titles = new Map<string, string>();
  const votes = new Map<string, Map<string, number>>();
  const favourites = new Map<string, Set<string>>();
  mocks.findAlbum.mockImplementation(async (target) =>
    titles.has(target.id) ? { id: titles.get(target.id), target } : undefined,
  );
  mocks.readITunesCatalog.mockImplementation(async (params) => ({
    item: fixtures.find((x) => x.id === params.get("id")),
  }));
  mocks.importAlbum.mockImplementation(async (target) => {
    const key = crypto.randomUUID();
    titles.set(target.id, key);
    votes.set(key, new Map());
    favourites.set(key, new Set());
    return { target, id: key };
  });
  const state = (user: string, key: string) => {
    const values = votes.get(key)!;
    return {
      rating: values.get(user) ?? null,
      favourite: favourites.get(key)!.has(user),
      ratingCount: values.size,
      average: values.size
        ? [...values.values()].reduce((n, v) => n + v, 0) / values.size
        : null,
    };
  };
  mocks.albumRating.mockImplementation(async (db, key) => state(db.id, key));
  mocks.updateEntry.mockImplementation(
    async (db, { id: key, rating, favourite }) => {
      const values = votes.get(key)!;
      if (rating === null) values.delete(db.id);
      else if (rating !== undefined) values.set(db.id, rating);
      if (favourite === true) favourites.get(key)!.add(db.id);
      else if (favourite === false) favourites.get(key)!.delete(db.id);
      return state(db.id, key);
    },
  );
  async function read(entry: typeof source | typeof deluxe) {
    const response = await GET(
      new Request(path + "?provider=itunes&id=" + entry.id),
    );
    return (await response.json()).data;
  }
  const save = (entry: typeof source | typeof deluxe, rating: number | null) =>
    patch({ source: entry, target: entry, rating });
  await save(deluxe, 3.5);
  await save(source, 4);
  const favourite = (entry: typeof source | typeof deluxe, selected: boolean) =>
    patch({ source: entry, target: entry, favourite: selected });
  expect((await favourite(source, true)).status).toBe(200);
  expect(await read(source)).toMatchObject({ favourite: true, rating: 4 });
  expect(await read(deluxe)).toMatchObject({ favourite: false, rating: 3.5 });
  expect(titles.size).toBe(2);
  expect(mocks.readITunesCatalog.mock.calls.map(([p]) => p.get("id"))).toEqual([
    deluxe.id,
    source.id,
  ]);
  mocks.identity.mockResolvedValue({ user: { id: "other" } });
  expect(await read(source)).toMatchObject({ rating: null, favourite: false });
  await save(source, 2);
  mocks.identity.mockResolvedValue({ user: { id: "member" } });
  await save(source, 4.5);
  expect(await read(source)).toMatchObject({
    rating: 4.5,
    favourite: true,
    ratingCount: 2,
    average: 3.25,
  });
  expect((await patch({ source, target: deluxe, rating: null })).status).toBe(
    409,
  );
  await save(source, null);
  expect(await read(source)).toMatchObject({
    rating: null,
    favourite: true,
    average: 2,
    ratingCount: 1,
  });
  expect(await read(deluxe)).toMatchObject({
    rating: 3.5,
    average: 3.5,
    ratingCount: 1,
  });
  expect((await favourite(source, false)).status).toBe(200);
  expect(await read(source)).toMatchObject({ favourite: false, rating: null });
  mocks.identity.mockResolvedValue({ user: { id: "other" } });
  expect((await read(source)).rating).toBe(2);
  expect((await read(deluxe)).rating).toBeNull();
});
it("refuses to map a store rating when the verified release differs from the representative edition", async () => {
  mocks.albumEvidence.mockResolvedValue({
    scope: "group",
    id: group.id,
    releaseId: id,
    itemId: "Q123",
  });
  mocks.lookupMusic.mockResolvedValue({
    ...group,
    kind: "release-group",
    wikidataId: "Q123",
    edition: { id: crypto.randomUUID() },
  });
  expect((await patch({ source, target: group, rating: 5 })).status).toBe(409);
  expect(mocks.updateEntry).not.toHaveBeenCalled();
  expect(mocks.importAlbum).not.toHaveBeenCalled();
});

it("can favourite a verified album independently of its rating and rejects an empty change", async () => {
  mocks.updateEntry.mockResolvedValue({
    rating: null,
    favourite: true,
    average: null,
    ratingCount: 0,
  });
  expect((await patch({ source, target: source })).status).toBe(400);
  expect(
    (await patch({ source, target: source, favourite: "yes" })).status,
  ).toBe(400);
  expect(mocks.updateEntry).not.toHaveBeenCalled();
  const result = await patch({ source, target: source, favourite: true });
  expect((await result.json()).data).toEqual({
    target: source,
    rating: null,
    favourite: true,
    average: null,
    ratingCount: 0,
  });
  expect(mocks.importAlbum).toHaveBeenCalledWith(
    source,
    "Album edition 1802175271",
  );
  expect(mocks.updateEntry).toHaveBeenCalledWith(
    expect.objectContaining({ id: "member" }),
    { id, favourite: true },
  );
  mocks.findAlbum.mockResolvedValueOnce({ id, target: group });
  expect(
    (await patch({ source, target: source, favourite: false })).status,
  ).toBe(409);
});
