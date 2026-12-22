import { expect, it } from "vitest";
import { buildTaste, type Signal } from "./taste";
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
