import type { CreditRef } from "./culture-types";
export type Signal = {
  genreRefs?: CreditRef[];
  directorRefs?: CreditRef[];
  rating: number | null;
  favourite: boolean;
  plays: number;
  genres: string[];
  directors: string[];
};
function compare(a: string, b: string) {
  return a < b ? -1 : a > b ? 1 : 0;
}
type Axis = "genres" | "directors";

// Preserve signed dimensions for future consumers. The presentation uses only positive affinities.
export function buildTaste(signals: Signal[]) {
  const totals = { ratings: 0, favourites: 0, viewings: 0 };
  const axes = {
    genres: new Map<string, { name: string; id?: string; units: number }>(),
    directors: new Map<string, { name: string; id?: string; units: number }>(),
  };
  for (const row of signals) {
    if (row.rating !== null) totals.ratings++;
    if (row.favourite) totals.favourites++;
    totals.viewings += row.plays;
    const weight =
      (row.rating === null ? 0 : 2 * row.rating - 5.5) +
      (row.favourite ? 4 : 0) +
      Math.min(row.plays, 3) * 0.5;
    for (const axis of ["genres", "directors"] as const) {
      const refs = (axis === "genres" ? row.genreRefs : row.directorRefs) ?? [];
      const labels = new Map<string, { id?: string; name: string }>();
      for (const ref of refs) {
        const key = "id:" + ref.id;
        if (!labels.has(key) || ref.name < labels.get(key)!.name)
          labels.set(key, ref);
      }
      for (const name of row[axis])
        if (!refs.some((ref) => ref.name === name))
          labels.set("legacy:" + name, { name });
      const share = Math.round((weight * 1000) / Math.max(1, labels.size));
      for (const [key, label] of labels) {
        const existing = axes[axis].get(key);
        axes[axis].set(key, {
          ...label,
          name:
            existing && existing.name < label.name ? existing.name : label.name,
          units: (existing?.units ?? 0) + share,
        });
      }
    }
  }
  function rank(axis: Axis) {
    return [...axes[axis].values()]
      .map(({ units, ...label }) => ({ ...label, score: units / 1000 }))
      .sort(
        (a, b) =>
          b.score - a.score ||
          (a.name < b.name
            ? -1
            : a.name > b.name
              ? 1
              : compare(a.id ?? "", b.id ?? "")),
      );
  }
  return {
    version: 1,
    ...totals,
    genres: rank("genres"),
    directors: rank("directors"),
  };
}
