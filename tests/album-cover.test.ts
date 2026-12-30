import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { AlbumCover } from "@/components/culture/album-cover";
import { permittedCover, type CoverCandidate } from "@/modules/album-cover";
import { historicalCovers, storeCovers } from "@/providers/cover-art-archive";

const release = "00000000-0000-4000-8000-000000000011";
const group = "00000000-0000-4000-8000-000000000012";
const candidate: CoverCandidate = {
  itemId: "Q123",
  collectionId: "456",
  kind: "release",
  mbid: release,
};
const review = {
  ...candidate,
  use: "nerdo-album-detail" as const,
  releaseId: release,
  imageId: "98765",
  credit: "Synthetic artwork credit",
  terms: "https://rights.example.invalid/98765",
};

it("uses the placeholder without a reviewed file and never guesses a front image", () => {
  const sources = storeCovers(permittedCover(candidate));
  expect(sources).toEqual([]);
  const html = renderToStaticMarkup(
    createElement(AlbumCover, { name: "Fixture", sources }),
  );
  expect(html).toContain("Cover unavailable");
  expect(html).not.toMatch(/<img|<figcaption|https:|Apple Music/);
});

it("rejects incomplete rights, conflicting approvals and mismatched identifiers", () => {
  expect(permittedCover(undefined, [review])).toBeNull();
  expect(
    permittedCover(candidate, [review, { ...review, imageId: "123" }]),
  ).toBeNull();
  for (const change of [
    { credit: " " },
    { terms: "http://example.invalid" },
    { terms: "invalid" },
    { terms: "https://name@example.invalid/" },
    { imageId: "front" },
    { imageId: "../123" },
    { releaseId: group },
    { collectionId: "457" },
    { itemId: "Q124" },
    { mbid: group },
    { kind: "release-group" as const },
  ])
    expect(permittedCover(candidate, [{ ...review, ...change }])).toBeNull();
});

it.each(["release", "release-group"] as const)(
  "pins the permitted %s thumbnail to one file and credits it without fetching artwork",
  (kind) => {
    const link = {
      ...candidate,
      kind,
      mbid: kind === "release" ? release : group,
    };
    const sources = storeCovers(permittedCover(link, [{ ...review, ...link }]));
    expect(sources).toHaveLength(1);
    expect(sources[0].src).toBe(
      "https://coverartarchive.org/release/" + release + "/98765-250.jpg",
    );
    // No real archive URL reaches the rendered fixture.
    const html = renderToStaticMarkup(
      createElement(AlbumCover, {
        name: "Fixture",
        sources: [
          { ...sources[0], src: "https://images.example.invalid/mock-250.jpg" },
        ],
      }),
    );
    expect(html).toContain("https://images.example.invalid/mock-250.jpg");
    expect(html).toContain("Cover Art Archive");
    expect(html).toContain(review.credit);
    expect(html).toContain(review.terms);
    expect(html).toMatch(/referrerpolicy="no-referrer"/i);
    expect(html).toContain('loading="lazy"');
    if (kind === "release-group") {
      expect(html).toContain("Release group artwork");
      expect(html).toContain("May vary by edition.");
      expect(html).not.toContain("Edition artwork");
    } else {
      expect(html).toContain("MusicBrainz release artwork");
      expect(html).not.toContain("Release group artwork");
    }
  },
);

it("keeps historical release and group sources ordered and separate from store covers", () => {
  expect(historicalCovers(group, release, "development")).toEqual([
    {
      kind: "release",
      src: "https://coverartarchive.org/release/" + release + "/front-250",
    },
    {
      kind: "release-group",
      src: "https://coverartarchive.org/release-group/" + group + "/front-250",
    },
  ]);
  expect(historicalCovers("456", "456", "development")).toEqual([]);
});

it("suppresses historical artwork in every built application", () => {
  for (const runtime of ["production", "test"]) {
    const sources = historicalCovers(group, release, runtime);
    expect(sources).toEqual([]);
    const html = renderToStaticMarkup(
      createElement(AlbumCover, { name: "Fixture", sources }),
    );
    expect(html).toContain("Cover unavailable");
    expect(html).not.toContain("coverartarchive.org");
  }
});
