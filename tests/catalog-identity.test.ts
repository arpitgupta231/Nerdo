import { expect, it, vi } from "vitest";
import { catalogSource } from "@/modules/catalog-identity";
import { readITunesCatalog } from "@/modules/itunes-catalog";
import { entryPatch, logEntry, membership } from "@/modules/library-validation";
import { attachment } from "@/modules/feed-contract";

const titleId = "4d49bf82-b584-4ad0-aff9-f38aa9b2f1c6";

it("keeps provider, kind and canonical ID together across overlapping numbers", () => {
  for (const [provider, kind] of [
    ["itunes", "artist"],
    ["itunes", "album"],
    ["tmdb", "movie"],
    ["tmdb", "tv"],
  ]) {
    const ref = { provider, kind, id: "19" };
    expect(catalogSource.parse({ ...ref, name: "Example" })).toEqual(ref);
    expect(
      catalogSource.safeParse({
        ...ref,
        provider: provider === "itunes" ? "tmdb" : "itunes",
      }).success,
    ).toBe(false);
    for (const id of [19, "019", "0", "1e3", "9007199254740992", titleId])
      expect(catalogSource.safeParse({ ...ref, id }).success).toBe(false);
  }
});

it("does not accept a store ID for saves, diary, collections or posts", () => {
  const id = "19";
  expect(entryPatch.safeParse({ id, rating: 5 }).success).toBe(false);
  expect(logEntry.safeParse({ id, date: "2020-01-01" }).success).toBe(false);
  expect(
    membership.safeParse({ id: titleId, titleId: id, included: true }).success,
  ).toBe(false);
  for (const kind of ["artist", "album", "title"]) {
    expect(attachment.safeParse({ kind, id }).success).toBe(false);
    expect(attachment.safeParse({ kind, id: titleId }).success).toBe(true);
  }
});

it("rejects a different artist or edition returned by the adapter", async () => {
  const provider = {
    lookup: vi.fn(async () => ({
      provider: "itunes" as const,
      kind: "artist" as const,
      id: "19",
      name: "Example",
      genre: null,
      storeUrl: null,
      releases: [],
    })),
    search: vi.fn(),
  };
  for (const query of ["kind=artist&id=20", "kind=album&id=19"])
    await expect(
      readITunesCatalog(new URLSearchParams(query), provider),
    ).rejects.toMatchObject({
      status: 502,
      code: "provider_error",
    });
  expect(provider.search).not.toHaveBeenCalled();
});
