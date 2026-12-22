export type Signal = {
  rating: number | null;
  favourite: boolean;
  plays: number;
  genres: string[];
  directors: string[];
};
type Axis = "genres" | "directors";

// Preserve signed dimensions for future consumers. The presentation uses only positive affinities.
export function buildTaste(signals: Signal[]) {
  const totals = { ratings: 0, favourites: 0, viewings: 0 };
  const axes = {
    genres: new Map<string, number>(),
    directors: new Map<string, number>(),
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
      const labels = new Set(row[axis]);
      // Fixed-point accumulation keeps the result independent of query order.
      const share = Math.round((weight * 1000) / Math.max(1, labels.size));
      for (const label of labels)
        axes[axis].set(label, (axes[axis].get(label) ?? 0) + share);
    }
  }
  function rank(axis: Axis) {
    return [...axes[axis]]
      .map(([name, units]) => ({ name, score: units / 1000 }))
      .sort(
        (a, b) =>
          b.score - a.score || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0),
      );
  }
  return {
    version: 1,
    ...totals,
    genres: rank("genres"),
    directors: rank("directors"),
  };
}
