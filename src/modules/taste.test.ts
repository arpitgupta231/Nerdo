import { expect, it } from "vitest";
import { buildTaste, buildTastePortrait, type Signal } from "./taste";
const base: Signal = {
  rating: null,
  favourite: false,
  plays: 0,
  genres: ["Drama"],
  directors: ["Lee"],
};
it("does not infer a taste before activity", () =>
  expect(buildTaste([]).genres).toEqual([]));
it("weights half-stars, favourites and repeat views deterministically", () => {
  const a = {
    ...base,
    rating: 4.5,
    favourite: true,
    plays: 5,
    genres: ["Drama", "Comedy"],
  };
  const b = { ...base, rating: 1 };
  const result = buildTaste([a, b]);
  expect(result).toEqual(buildTaste([b, a]));
  expect(result.genres).toEqual([
    { name: "Comedy", score: 4.5 },
    { name: "Drama", score: 1 },
  ]);
  expect(result.directors[0].score).toBe(5.5);
  expect(result.viewings).toBe(5);
});
it("de-duplicates credits, splits weight and resolves ties by name", () => {
  expect(
    buildTaste([{ ...base, plays: 1, directors: ["Z", "A", "Z"] }]).directors,
  ).toEqual([
    { name: "A", score: 0.25 },
    { name: "Z", score: 0.25 },
  ]);
});

it("keeps namesakes separate, deduplicates credits and picks a stable alias", () => {
  const lee = { id: "tmdb:person:1", name: "Lee" };
  const a = {
    ...base,
    plays: 2,
    directorRefs: [lee, lee, { ...lee, id: "other:person:1" }],
  };
  const b = {
    ...base,
    plays: 2,
    directors: ["Li"],
    directorRefs: [{ ...lee, name: "Li" }],
  };
  expect(buildTaste([a, b])).toEqual(buildTaste([b, a]));
  expect(buildTaste([a, b]).directors).toEqual([
    { ...lee, score: 1.5 },
    { name: "Lee", id: "other:person:1", score: 0.5 },
  ]);
  expect(buildTaste([a, { ...base, plays: 1 }]).directors).toHaveLength(3);
});

const titleSignal = (
  id: string,
  name: string,
  updates: Partial<Signal> = {},
) => ({
  ...base,
  ...updates,
  title: { id, name },
});

it("grounds a recurring pattern in its strongest titles and shows contrary evidence", () => {
  const rows = [
    titleSignal("b", "Beta", { rating: 4.5, plays: 2 }),
    titleSignal("a", "Alpha", { favourite: true }),
    titleSignal("c", "Gamma", { rating: 2 }),
  ];
  const portrait = buildTastePortrait(rows);
  expect(portrait).toEqual(buildTastePortrait([...rows].reverse()));
  expect(portrait.titleCount).toBe(3);
  expect(portrait.genres[0]).toEqual({
    name: "Drama",
    supportingTitles: 2,
    examples: [
      { id: "b", name: "Beta", rating: 4.5, plays: 2, favourite: false },
      { id: "a", name: "Alpha", rating: null, plays: 0, favourite: true },
    ],
    contrast: { id: "c", name: "Gamma", rating: 2, plays: 0, favourite: false },
  });
  expect(buildTaste(rows).genres).toEqual([{ name: "Drama", score: 7 }]);
  expect(JSON.stringify(buildTaste(rows))).not.toContain("Alpha");
});

it("caps examples, handles ties deterministically, and keeps namesake credits separate", () => {
  const rows = ["c", "a", "b"].map((id) =>
    titleSignal(id, "Same title", {
      favourite: true,
      directorRefs: [{ id: "one", name: "Lee" }],
    }),
  );
  rows.push(
    titleSignal("d", "Fourth", {
      plays: 1,
      rating: 4,
      directorRefs: [{ id: "two", name: "Lee" }],
    }),
  );
  const { directors } = buildTastePortrait(rows);
  expect(
    directors.map((x) => [
      x.id,
      x.supportingTitles,
      x.examples.map((t) => t.id),
    ]),
  ).toEqual([
    ["one", 3, ["a", "b"]],
    ["two", 1, ["d"]],
  ]);
  expect(buildTastePortrait(rows)).toEqual(
    buildTastePortrait([...rows].reverse()),
  );
});

it("does not make missing credits or non-positive signals into preferences", () => {
  const portrait = buildTastePortrait([
    titleSignal("a", "Missing credits", {
      rating: 5,
      genres: [],
      directors: [],
    }),
    titleSignal("b", "Low rating", { rating: 1, plays: 2 }),
  ]);
  expect(portrait).toMatchObject({
    titleCount: 2,
    ratings: 2,
    viewings: 2,
    genres: [],
    directors: [],
  });
  const one = buildTastePortrait([titleSignal("a", "One title", { plays: 1 })]);
  expect(one.genres).toEqual([]);
  expect(one.frequentGenres).toEqual([{ name: "Drama", plays: 1 }]);
  expect(buildTastePortrait([])).toMatchObject({
    titleCount: 0,
    genres: [],
    directors: [],
  });
});

it("keeps consumption separate from preferences across all three media", () => {
  const rows = [
    {
      ...base,
      title: {
        id: "1",
        name: "Encore",
        kind: "album" as const,
        date: "1997-02-01",
      },
      artists: ["Act", "Act"],
      genres: ["Pop", "Pop"],
      directors: [],
      rating: 1,
      plays: 70,
      reviewed: true,
    },
    {
      ...base,
      title: { id: "2", name: "Seasons", kind: "tv" as const, date: "2019" },
      language: "ja",
      genres: ["Mystery"],
      rating: 4.5,
      plays: 2,
    },
    {
      ...base,
      title: {
        id: "3",
        name: "First",
        kind: "movie" as const,
        date: "2011-11-10",
      },
      language: "ja",
      genres: ["Mystery"],
      rating: 5,
      plays: 1,
      favourite: true,
    },
    {
      ...base,
      title: { id: "4", name: "Live", kind: "album" as const },
      artists: ["Echo", "Echo"],
      directors: [],
      genres: ["Rock"],
      rating: 4,
      plays: 5,
      reviewed: true,
    },
  ];
  const p = buildTastePortrait(rows);
  expect(p).toEqual(buildTastePortrait([...rows].reverse()));
  expect(p).toMatchObject({
    ratings: 4,
    reviews: 2,
    favourites: 1,
    viewings: 78,
    titleCount: 4,
    average: 3.625,
    repeated: 3,
    media: {
      album: { titles: 2, plays: 75, ratings: 2 },
      movie: { titles: 1, plays: 1 },
      tv: { titles: 1, plays: 2 },
    },
    languages: [{ name: "Japanese", supportingTitles: 2 }],
    decades: [{ name: "2010s", supportingTitles: 2 }],
    artists: [{ name: "Echo", supportingTitles: 1 }],
    directors: [{ name: "Lee", supportingTitles: 2 }],
  });
  expect(p.frequentGenres[0]).toEqual({ name: "Pop", plays: 70 });
  expect(p.genres.map((g) => g.name)).toEqual(["Mystery", "Rock"]);
  expect(
    p.histogram.filter((bin) => bin.count > 0).map((r) => r.stars),
  ).toEqual([1, 4, 4.5, 5]);
});

it("uses review activity without treating private text or repetition as approval", () => {
  const reviewed = {
    ...base,
    title: {
      id: "1",
      name: "Repeated",
      kind: "album" as const,
      date: "unknown",
    },
    artists: ["Test"],
    language: "und",
    reviewed: true,
    plays: 55,
  };
  const portrait = buildTastePortrait([reviewed]);
  expect(buildTastePortrait([{ ...reviewed, plays: 0 }])).toMatchObject({
    titleCount: 1,
    reviews: 1,
    viewings: 0,
    frequentGenres: [],
    artists: [],
    media: { album: { titles: 1, plays: 0 } },
  });
  expect(portrait).toMatchObject({
    reviews: 1,
    average: null,
    languages: [],
    decades: [],
    artists: [],
    genres: [],
    viewings: 55,
  });
  const other = {
    ...reviewed,
    title: { id: "2", name: "Other" },
    artists: ["A"],
    reviewed: false,
    rating: 4,
  };
  expect(
    buildTastePortrait([{ ...reviewed, rating: 4 }, other]).artists[0].name,
  ).toBe("Test");
  expect(
    buildTastePortrait([{ ...reviewed, rating: 3 }, other]).artists.map(
      (a) => a.name,
    ),
  ).toEqual(["A"]);
  expect(
    buildTastePortrait([{ ...reviewed, plays: 0, favourite: true }, other])
      .artists[0].name,
  ).toBe("Test");
  expect(
    buildTastePortrait([{ ...reviewed, rating: 5, language: "invalid" }])
      .languages,
  ).toEqual([]);
});
