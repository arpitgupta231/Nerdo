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
  expect(one.genres[0]).toMatchObject({
    supportingTitles: 1,
    examples: [{ plays: 1, favourite: false, rating: null }],
  });
  expect(buildTastePortrait([])).toMatchObject({
    titleCount: 0,
    genres: [],
    directors: [],
  });
});
