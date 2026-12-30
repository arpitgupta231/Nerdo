import { expect, it } from "vitest";
import { destination, catalogBack, via } from "./return-route";
it.each([
  "//evil.test",
  "https://evil.test",
  "/\\evil",
  "/%2f%2fexample",
  "/catalog/../login",
  "/login",
  "/library?next=/login",
  "/catalog\n",
  "/catalog/123456789012345678901234567890123456",
  ["/taste"],
])("rejects unsafe or ambiguous returns %j", (value) =>
  expect(destination(value)).toBeUndefined(),
);
it("preserves nested searches and limits the back link", () => {
  const from = "/catalog?kind=tv&q=A%26B&page=2";
  const title =
    "/catalog/3ce9f73e-5eb0-45dc-90d6-016a1aee2ffd?from=" +
    encodeURIComponent(from);
  expect(destination(title)).toBe(title);
  expect(catalogBack(from)).toBe(from);
  expect(catalogBack("/taste")).toBe("/catalog");
  expect(via("/login", "/taste")).toBe("/login?returnTo=%2Ftaste");
});

it.each([
  "/feed?following=yes",
  "/feed?media=movie&following=yes",
  "/feed?community=album",
  "/profile?view=posts",
  "/taste?view=matching",
  "/feed/communities",
  "/communities/indie-cinema",
  "/profile",
  "/u/sunrise?view=followers&after=coffee",
  ...["movie", "tv", "artist", "album"].map((kind) => "/feed?media=" + kind),
])("retains the exact social destination %s", (target) => {
  expect(destination(target)).toBe(target);
  expect(via("/login", target)).toBe(
    "/login?returnTo=" + encodeURIComponent(target),
  );
});
it.each([
  "/feed?following=true",
  "/feed?following=yes&following=yes",
  "/feed?media=movies",
  "/feed?media=movie%26next%3Dfoo",
  "/feed?community=INVALID",
  "/feed?community=tv&media=tv",
  "/feed?community=artist&following=yes",
  "/feed?kind=title",
  "/feed?id=123",
  "/feed?kind=artist&id=42",
  "/profile?view=other",
  "/profile?view=matching&member=other",
  "/taste?view=matching&member=other",
  "/taste?view=matching&view=matching",
  "/feed/communities?next=/login",
  "/feed/communities/../login",
  "/communities/feed",
  "/communities/../login",
  "/communities/indie-cinema?next=/login",
  "/communities/indie-cinema?kind=album",
  "/profile?view=posts&view=posts",
  "/profile?view=posts&returnTo=/feed",
  "/profile?view=posts&member=other",
])("rejects unsupported social destinations %s", (target) =>
  expect(destination(target)).toBeUndefined(),
);

it("resumes a specific album after login without accepting arbitrary music paths", () => {
  for (const path of [
    "/catalog/music/album/3ce9f73e-5eb0-45dc-90d6-016a1aee2ffd",
    "/catalog/music/itunes/album/1802175271",
  ])
    expect(destination(path + "?q=test")).toBe(path);
  expect(destination("/catalog/music/itunes/album/../feed")).toBeUndefined();
});

it("canonicalizes the old Profile matching return destination", () => {
  expect(destination("/profile?view=matching")).toBe("/taste?view=matching");
});
