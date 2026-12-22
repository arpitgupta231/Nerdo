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
