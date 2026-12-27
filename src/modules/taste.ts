import type { CreditRef } from "./culture-types";

export type Signal = {
  title?: {
    id: string;
    name: string;
    kind?: "movie" | "tv";
    date?: string | null;
  };
  genreRefs?: CreditRef[];
  directorRefs?: CreditRef[];
  rating: number | null;
  favourite: boolean;
  plays: number;
  genres: string[];
  directors: string[];
};

type Axis = "genres" | "directors";
const axes = ["genres", "directors"] as const;
type Label = { name: string; id?: string };
type Example = NonNullable<Signal["title"]> &
  Pick<Signal, "rating" | "favourite" | "plays">;
type Bucket = Label & {
  units: number;
  supportingTitles: number;
  counter?: { units: number; title: Example };
  examples: { units: number; title: Example }[];
};
export type TasteInsight = Label & {
  supportingTitles: number;
  examples: Example[];
  contrast?: Example;
};

function compare(a: string, b: string) {
  return a < b ? -1 : a > b ? 1 : 0;
}

function aggregate(signals: Signal[], explain: boolean) {
  const totals = { ratings: 0, favourites: 0, viewings: 0 };
  const buckets: Record<Axis, Map<string, Bucket>> = {
    genres: new Map(),
    directors: new Map(),
  };
  for (const row of signals) {
    if (row.rating !== null) totals.ratings++;
    if (row.favourite) totals.favourites++;
    totals.viewings += row.plays;
    const weight =
      (row.rating === null ? 0 : 2 * row.rating - 5.5) +
      (row.favourite ? 4 : 0) +
      Math.min(row.plays, 3) * 0.5;
    for (const axis of axes) {
      const refs = (axis === "genres" ? row.genreRefs : row.directorRefs) ?? [];
      const labels = new Map<string, Label>();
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
        const bucket: Bucket = buckets[axis].get(key) ?? {
          ...label,
          units: 0,
          supportingTitles: 0,
          examples: [],
        };
        if (label.name < bucket.name) bucket.name = label.name;
        bucket.units += share;
        if (explain && share > 0 && row.title) {
          bucket.supportingTitles++;
          bucket.examples.push({
            units: share,
            title: {
              ...row.title,
              rating: row.rating,
              favourite: row.favourite,
              plays: row.plays,
            },
          });
          bucket.examples.sort(
            (a, b) =>
              b.units - a.units ||
              compare(a.title.name, b.title.name) ||
              compare(a.title.id, b.title.id),
          );
          if (bucket.examples.length > 2) bucket.examples.pop();
        }
        if (explain && share < 0 && row.title) {
          const current = bucket.counter;
          if (
            !current ||
            share < current.units ||
            (share === current.units &&
              (compare(row.title.name, current.title.name) ||
                compare(row.title.id, current.title.id)) < 0)
          ) {
            bucket.counter = {
              units: share,
              title: {
                ...row.title,
                rating: row.rating,
                favourite: row.favourite,
                plays: row.plays,
              },
            };
          }
        }
        buckets[axis].set(key, bucket);
      }
    }
  }
  function ranked(axis: Axis) {
    return [...buckets[axis].values()].sort(
      (a, b) =>
        b.units - a.units ||
        compare(a.name, b.name) ||
        compare(a.id ?? "", b.id ?? ""),
    );
  }
  return {
    ...totals,
    genres: ranked("genres"),
    directors: ranked("directors"),
  };
}

function label(bucket: Label) {
  return bucket.id === undefined
    ? { name: bucket.name }
    : { name: bucket.name, id: bucket.id };
}

// The v1 API keeps all signed dimensions and never exposes per-title evidence.
export function buildTaste(signals: Signal[]) {
  const { genres, directors, ...totals } = aggregate(signals, false);
  const score = (bucket: Bucket) => ({
    ...label(bucket),
    score: bucket.units / 1000,
  });
  return {
    version: 1,
    ...totals,
    genres: genres.map(score),
    directors: directors.map(score),
  };
}

// One source row per distinct title in the current member's library or diary.
export function buildTastePortrait(
  signals: (Signal & { title: NonNullable<Signal["title"]> })[],
) {
  const { genres, directors, ...totals } = aggregate(signals, true);
  const insights = (ranked: Bucket[]): TasteInsight[] =>
    ranked
      .filter((bucket) => bucket.units > 0 && bucket.examples.length > 0)
      .slice(0, 4)
      .map((bucket) => ({
        ...label(bucket),
        supportingTitles: bucket.supportingTitles,
        examples: bucket.examples.map((example) => example.title),
        ...(bucket.counter ? { contrast: bucket.counter.title } : {}),
      }));
  return {
    ...totals,
    titleCount: signals.length,
    genres: insights(genres),
    directors: insights(directors),
  };
}
