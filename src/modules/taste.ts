import type { CreditRef } from "./culture-types";

export type Signal = {
  title?: {
    id: string;
    name: string;
    kind?: "movie" | "tv" | "album";
    date?: string | null;
  };
  genreRefs?: CreditRef[];
  directorRefs?: CreditRef[];
  rating: number | null;
  favourite: boolean;
  reviewed?: boolean;
  plays: number;
  genres: string[];
  directors: string[];
  artists?: string[] | null;
  language?: string | null;
};

type Axis = "genres" | "directors" | "artists" | "decades" | "languages";
const apiAxes = ["genres", "directors"] as const;
const portraitAxes = [...apiAxes, "artists", "decades", "languages"] as const;
type Label = { name: string; id?: string };
type Example = NonNullable<Signal["title"]> &
  Pick<Signal, "rating" | "favourite" | "plays" | "reviewed">;
type Bucket = Label & {
  units: number;
  plays: number;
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

function byName(a: Label, b: Label) {
  return compare(a.name, b.name) || compare(a.id ?? "", b.id ?? "");
}

export function rankPreference(
  a: Label & { units: number },
  b: Label & { units: number },
) {
  return b.units - a.units || byName(a, b);
}

const languageNames = new Intl.DisplayNames(["en"], {
  type: "language",
  fallback: "none",
});
function values(row: Signal, axis: Axis) {
  if (axis === "decades") {
    const year = row.title?.date?.match(/^([1-9]\d{3})(?:-|$)/)?.[1];
    return year ? [year.slice(0, 3) + "0s"] : [];
  }
  if (axis === "languages") {
    const code = row.language?.trim().toLowerCase();
    if (
      !code ||
      !/^[a-z]{2,3}$/.test(code) ||
      ["xx", "und", "zxx", "mul"].includes(code)
    )
      return [];
    const name = languageNames.of(code);
    return name ? [name] : [];
  }
  return row[axis] ?? [];
}

function credits(row: Signal, axis: Axis) {
  const refs =
    (axis === "genres"
      ? row.genreRefs
      : axis === "directors"
        ? row.directorRefs
        : []) ?? [];
  const labels = new Map<string, Label>();
  for (const ref of refs) {
    const key = "id:" + ref.id;
    if (!labels.has(key) || ref.name < labels.get(key)!.name)
      labels.set(key, ref);
  }
  for (const value of values(row, axis)) {
    const name = value.trim();
    if (name && !refs.some((ref) => ref.name === name))
      labels.set("legacy:" + name, { name });
  }
  return labels;
}

// Preserve the published signed v1 weights used by matching suggestions.
function apiWeight(row: Signal) {
  return (
    (row.rating === null ? 0 : 2 * row.rating - 5.5) +
    (row.favourite ? 4 : 0) +
    Math.min(row.plays, 3) * 0.5
  );
}

// Score a title once. Writing a review reinforces a rating in either
// direction. Neither the review alone nor repeated plays imply approval.
function preference(row: Signal) {
  const delta = row.rating === null ? 0 : row.rating - 3;
  return (
    delta * Math.abs(delta) * (row.reviewed ? 1.25 : 1) +
    (row.favourite ? 2 : 0)
  );
}

function aggregate(signals: Signal[], explain: boolean) {
  const totals = { ratings: 0, favourites: 0, viewings: 0 };
  const buckets: Record<Axis, Map<string, Bucket>> = {
    genres: new Map(),
    directors: new Map(),
    artists: new Map(),
    decades: new Map(),
    languages: new Map(),
  };
  for (const row of signals) {
    if (row.rating !== null) totals.ratings++;
    if (row.favourite) totals.favourites++;
    totals.viewings += row.plays;
    const weight = explain ? preference(row) : apiWeight(row);
    for (const axis of explain ? portraitAxes : apiAxes) {
      const labels = credits(row, axis);
      const share = Math.round((weight * 1000) / Math.max(1, labels.size));
      for (const [key, label] of labels) {
        const bucket: Bucket = buckets[axis].get(key) ?? {
          ...label,
          units: 0,
          plays: 0,
          supportingTitles: 0,
          examples: [],
        };
        if (label.name < bucket.name) bucket.name = label.name;
        bucket.units += share;
        bucket.plays += row.plays;
        if (explain && share !== 0 && row.title) {
          const title: Example = {
            ...row.title,
            rating: row.rating,
            favourite: row.favourite,
            plays: row.plays,
            ...(row.reviewed ? { reviewed: true } : {}),
          };
          if (share > 0) {
            bucket.supportingTitles++;
            bucket.examples.push({ units: share, title });
            bucket.examples.sort(
              (a, b) => b.units - a.units || byName(a.title, b.title),
            );
            if (bucket.examples.length > 2) bucket.examples.pop();
          } else if (
            !bucket.counter ||
            share < bucket.counter.units ||
            (share === bucket.counter.units &&
              byName(title, bucket.counter.title) < 0)
          ) {
            bucket.counter = { units: share, title };
          }
        }
        buckets[axis].set(key, bucket);
      }
    }
  }
  function ranked(axis: Axis) {
    return [...buckets[axis].values()].sort(rankPreference);
  }
  return { totals, ranked };
}

function label(bucket: Label) {
  return bucket.id === undefined
    ? { name: bucket.name }
    : { name: bucket.name, id: bucket.id };
}

export function buildTaste(signals: Signal[]) {
  const { ranked, totals } = aggregate(signals, false);
  const score = (bucket: Bucket) => ({
    ...label(bucket),
    score: bucket.units / 1000,
  });
  return {
    version: 1,
    ...totals,
    genres: ranked("genres").map(score),
    directors: ranked("directors").map(score),
  };
}

function breakdown() {
  return { titles: 0, plays: 0, ratings: 0, stars: 0 };
}

// One source row per distinct title in the current member's library or diary.
export function buildTastePortrait(
  signals: (Signal & { title: NonNullable<Signal["title"]> })[],
) {
  const { ranked, totals } = aggregate(signals, true);
  const insights = (rows: Bucket[]): TasteInsight[] =>
    rows
      .filter((bucket) => bucket.units > 0 && bucket.examples.length > 0)
      .slice(0, 4)
      .map((bucket) => ({
        ...label(bucket),
        supportingTitles: bucket.supportingTitles,
        examples: bucket.examples.map((example) => example.title),
        ...(bucket.counter ? { contrast: bucket.counter.title } : {}),
      }));
  const media = { movie: breakdown(), tv: breakdown(), album: breakdown() };
  const histogram = Array.from({ length: 10 }, (_, i) => ({
    stars: (i + 1) / 2,
    count: 0,
  }));
  let reviews = 0,
    stars = 0,
    repeated = 0;
  for (const row of signals) {
    if (row.reviewed) reviews++;
    if (row.plays > 1) repeated++;
    const group = row.title.kind && media[row.title.kind];
    if (group) {
      group.titles++;
      group.plays += row.plays;
    }
    if (row.rating !== null) {
      histogram[row.rating * 2 - 1].count++;
      stars += row.rating;
      if (group) {
        group.ratings++;
        group.stars += row.rating;
      }
    }
  }
  const genres = ranked("genres");
  const frequentGenres = genres
    .filter((g) => g.plays > 0)
    .sort((a, b) => b.plays - a.plays || byName(a, b))
    .slice(0, 6)
    .map((g) => ({ ...label(g), plays: g.plays }));
  return {
    ...totals,
    titleCount: signals.length,
    reviews,
    media,
    histogram,
    repeated,
    frequentGenres,
    average: totals.ratings ? stars / totals.ratings : null,
    genres: insights(genres),
    directors: insights(ranked("directors")),
    artists: insights(ranked("artists")),
    decades: insights(ranked("decades")),
    languages: insights(ranked("languages")),
  };
}
