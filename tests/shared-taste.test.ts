import { expect, it } from "vitest";
import { sharedPortrait, type TasteSummary } from "@/modules/shared-taste";

const base: TasteSummary = {
  media: [],
  labels: [],
  loyal: false,
  deep: false,
  curator: false,
};
const movie = { kind: "movie", titles: 6, weight: 8 } as const;
const album = { kind: "album", titles: 3, weight: 4 } as const;
const tv = { kind: "tv", titles: 3, weight: 4 } as const;
it("withholds sparse and tied two-medium results", () => {
  expect(sharedPortrait(null)).toBeNull();
  for (const media of [
    [],
    [album],
    [{ ...movie, titles: 5 }],
    [album, tv],
    [tv, album],
  ])
    expect(sharedPortrait({ ...base, media })).toBeNull();
});
it("rebuilds the class on changed weights, without counting volume as approval", () => {
  const summary = { ...base, media: [movie, tv, album] };
  expect(sharedPortrait(summary)?.primary).toBe("Culture Omnivore");
  for (const [entry, name] of [
    [movie, "Cinephile"],
    [tv, "Series Explorer"],
    [album, "Album Head"],
  ] as const) {
    const media = summary.media.map((m) =>
      m === entry ? { ...m, weight: 20 } : m,
    );
    expect(sharedPortrait({ ...base, media })?.primary).toBe(name);
    expect(sharedPortrait({ ...base, media: media.reverse() })?.primary).toBe(
      name,
    );
  }
});
it("returns only supported labels and one evidence-backed trait", () => {
  const input: TasteSummary = {
    ...base,
    media: [movie, { ...album, titles: 2 }],
    labels: ["Z", "A", "Rare"].map((name) => ({
      name,
      titles: name === "Rare" ? 2 : 3,
      units: 12,
      axis: "genre",
    })),
  };
  const result = sharedPortrait(input);
  expect(result).toEqual({
    primary: "Cinephile",
    trait: null,
    mix: [{ kind: "movie", percent: 100 }],
    genres: [
      { axis: "genre", name: "A" },
      { axis: "genre", name: "Z" },
    ],
    creators: [],
  });
  expect(sharedPortrait({ ...input, deep: true })?.trait).toBe(
    "Deep Cut Explorer",
  );
  expect(sharedPortrait({ ...input, deep: true, curator: true })?.trait).toBe(
    "The Curator",
  );
  expect(
    sharedPortrait({ ...input, deep: true, curator: true, loyal: true })?.trait,
  ).toBe("Genre Loyalist");
});
