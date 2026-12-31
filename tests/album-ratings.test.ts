import { beforeEach, it, expect, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { GET, PATCH, POST } from "@/app/api/v1/library/album/route";
import { AlbumStars } from "@/components/culture/album-rating";
import { ApiError } from "@/lib/api/http";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
const mocks = vi.hoisted(() => ({
  identity: vi.fn(),
  profile: vi.fn(),
  findAlbum: vi.fn(),
  importAlbum: vi.fn(),
  lookupMusic: vi.fn(),
  verifyITunesTag: vi.fn(),
  albumEvidence: vi.fn(),
  updateEntry: vi.fn(),
  albumRating: vi.fn(),
  addLog: vi.fn(),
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
  initialReviewAudience: async () => "members",
  addLog: mocks.addLog,
  updateEntry: mocks.updateEntry,
}));
vi.mock("@/modules/music-catalog", () => ({ lookupMusic: mocks.lookupMusic }));
vi.mock("@/modules/itunes-catalog", () => ({
  verifyITunesTag: mocks.verifyITunesTag,
}));
vi.mock("@/providers/catalog-wikidata", () => ({
  albumEvidence: mocks.albumEvidence,
}));
const source = { provider: "itunes", id: "1802175271" } as const;
const details = {
  title: "New Wave",
  date: "2024-09-03",
  artists: ["Luna"],
  genres: ["Rock"],
};
const defaults = { watchlist: false, review: null, spoiler: false };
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
  mocks.verifyITunesTag.mockResolvedValue({
    ...source,
    kind: "album",
    name: details.title,
    artistCredit: details.artists[0],
    genre: details.genres[0],
    releaseDate: details.date,
  });
  mocks.importAlbum.mockImplementation(async (target) => ({ id, target }));
  mocks.updateEntry.mockResolvedValue({
    rating: 4.5,
    average: 4,
    ratingCount: 2,
    favourite: false,
    ...defaults,
    review: "private",
  });
});

it("creates only a server-confirmed edition and returns only the current member’s activity and aggregates", async () => {
  const initial = await get();
  expect((await initial.json()).data).toEqual({
    target: source,
    reviewAudience: "members",
    rating: null,
    favourite: false,
    ...defaults,
    average: null,
    ratingCount: 0,
  });
  expect(mocks.importAlbum).not.toHaveBeenCalled();
  const r = await patch({ source, target: source, rating: 4.5 });
  expect((await r.json()).data).toEqual({
    target: source,
    rating: 4.5,
    favourite: false,
    ...defaults,
    review: "private",
    average: 4,
    ratingCount: 2,
  });
  expect(mocks.importAlbum).toHaveBeenCalledWith(source, details);
  expect(mocks.updateEntry).toHaveBeenCalledWith(
    expect.objectContaining({ id: "member" }),
    { id, rating: 4.5 },
  );
});
it("keeps previously stored alias ratings without provider calls", async () => {
  mocks.findAlbum.mockResolvedValue({ id, target: group });
  for (const origin of [source, group])
    expect(
      (await patch({ source: origin, target: group, rating: 4.5 })).status,
    ).toBe(200);
  expect(mocks.verifyITunesTag).not.toHaveBeenCalled();
  expect(mocks.importAlbum).not.toHaveBeenCalled();
  expect(mocks.lookupMusic).not.toHaveBeenCalled();
});
it("prevents stale or conflicting links from exposing, clearing or retargeting a rating", async () => {
  expect((await get()).status).toBe(200);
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
it("does not create an identity without successful exact provider verification", async () => {
  mocks.verifyITunesTag.mockRejectedValue(
    new ApiError(503, "provider_unavailable", "Unavailable"),
  );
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
        ...defaults,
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
  expect(html).toContain("Listen later");
  expect(html).toContain("Write a review");
  expect(html).toContain("Log a listen");
  expect(html).toContain("Listened on");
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
  mocks.verifyITunesTag.mockImplementation(async (_kind, key) => {
    const item = fixtures.find((x) => x.id === key);
    if (!item) throw new Error("unknown");
    return item;
  });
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
  expect(mocks.verifyITunesTag.mock.calls.map(([, key]) => key)).toEqual([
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
    ...defaults,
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
    ...defaults,
    average: null,
    ratingCount: 0,
  });
  expect(mocks.importAlbum).toHaveBeenCalledWith(source, details);
  expect(mocks.updateEntry).toHaveBeenCalledWith(
    expect.objectContaining({ id: "member" }),
    { id, favourite: true },
  );
  mocks.findAlbum.mockResolvedValueOnce({ id, target: group });
  expect(
    (await patch({ source, target: source, favourite: false })).status,
  ).toBe(409);
});

function listen(payload: object) {
  return POST(
    new Request(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),
  );
}
it("saves and clears private album reviews through the resolved member entry", async () => {
  const identity = { source, target: source };
  expect(
    (
      await patch({
        ...identity,
        review: "  private ",
        spoiler: true,
        reviewAudience: "private",
      })
    ).status,
  ).toBe(200);
  expect(mocks.importAlbum).toHaveBeenCalledWith(source, details);
  expect(mocks.updateEntry).toHaveBeenCalledWith(
    expect.objectContaining({ id: "member" }),
    { id, review: "private", spoiler: true, reviewAudience: "private" },
  );
  mocks.findAlbum.mockResolvedValue({ id, target: source });
  const edit = {
    review: "Updated",
    reviewAudience: "mutuals",
    previousReviewAudience: "private",
  };
  expect((await patch({ ...identity, ...edit })).status).toBe(200);
  expect(mocks.updateEntry).toHaveBeenLastCalledWith(expect.anything(), {
    id,
    ...edit,
  });
  expect((await patch({ ...identity, review: null })).status).toBe(200);
  expect(mocks.updateEntry).toHaveBeenLastCalledWith(expect.anything(), {
    id,
    review: null,
  });
  expect(mocks.addLog).not.toHaveBeenCalled();
});
it("rejects orphan spoiler flags, empty reviews, forged metadata and invalid listens", async () => {
  for (const input of [
    { spoiler: true },
    { review: null, spoiler: true },
    { review: " " },
    { review: "x".repeat(5001) },
    { reviewAudience: "members", rating: 5 },
    { reviewAudience: "public", review: "text" },
    { rating: 3, title: "forged" },
  ]) {
    expect((await patch({ source, target: source, ...input })).status).toBe(
      400,
    );
  }
  for (const input of [
    { date: "2025-02-29" },
    { date: "2025-01-01", note: "x".repeat(1001) },
    { date: "2025-01-01", userId: id },
  ]) {
    expect((await listen({ source, target: source, ...input })).status).toBe(
      400,
    );
  }
  expect(mocks.findAlbum).not.toHaveBeenCalled();
});
it("records separate listens on the same day, preserves aliases and rejects stale targets", async () => {
  const date = "2025-01-01";
  mocks.addLog.mockResolvedValue({ id });
  expect((await listen({ source, target: source, date })).status).toBe(200);
  expect(mocks.addLog).toHaveBeenCalledWith(
    expect.objectContaining({ id: "member" }),
    { id, date, note: "" },
  );
  mocks.findAlbum.mockResolvedValue({ id, target: group });
  expect(
    (await listen({ source, target: group, date, note: " Second spin " }))
      .status,
  ).toBe(200);
  expect(mocks.addLog).toHaveBeenLastCalledWith(
    expect.objectContaining({ id: "member" }),
    { id, date, note: "Second spin" },
  );
  expect((await listen({ source, target: source, date })).status).toBe(409);
  expect(mocks.addLog).toHaveBeenCalledTimes(2);
  expect(mocks.updateEntry).not.toHaveBeenCalled();
});
it("does not block saved placeholder editions during a provider outage", async () => {
  mocks.findAlbum.mockResolvedValue({
    id,
    target: source,
    needsMetadata: true,
  });
  mocks.verifyITunesTag.mockRejectedValueOnce(
    new ApiError(503, "provider_unavailable", "Unavailable"),
  );
  expect(
    (await patch({ source, target: source, watchlist: true })).status,
  ).toBe(200);
  expect(mocks.updateEntry).toHaveBeenCalledWith(expect.anything(), {
    id,
    watchlist: true,
  });
  expect(mocks.importAlbum).not.toHaveBeenCalled();
  expect((await patch({ source, target: source, rating: 5 })).status).toBe(200);
  expect(mocks.importAlbum).toHaveBeenCalledWith(source, details);
});

it("prevents relinking during metadata enrichment and never creates unknown legacy editions", async () => {
  const date = "2025-01-01";
  expect((await listen({ source: group, target: group, date })).status).toBe(
    410,
  );
  mocks.findAlbum.mockResolvedValue({
    id,
    target: source,
    needsMetadata: true,
  });
  mocks.importAlbum.mockResolvedValue({
    id: crypto.randomUUID(),
    target: source,
  });
  expect((await listen({ source, target: source, date })).status).toBe(409);
  expect(mocks.addLog).not.toHaveBeenCalled();
});
