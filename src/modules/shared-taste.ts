import { rankPreference } from "./taste";

const classes = {
  movie: "Cinephile",
  tv: "Series Explorer",
  album: "Album Head",
} as const;
type Kind = keyof typeof classes;
export type TasteSummary = {
  media: { kind: Kind; titles: number; weight: number }[];
  labels: {
    axis: "genre" | "director" | "artist";
    name: string;
    units: number;
    titles: number;
  }[];
  loyal: boolean;
  curator: boolean;
  deep: boolean;
};

export function sharedPortrait(summary: TasteSummary | null) {
  if (!summary) return null;
  const media = summary.media
    .filter((m) => m.titles >= 3 && m.weight > 0)
    .sort(
      (a, b) =>
        b.titles - a.titles || (a.kind < b.kind ? -1 : a.kind > b.kind ? 1 : 0),
    );
  const total = media.reduce((sum, m) => sum + m.titles, 0);
  if (total < 6) return null;
  const weight = media.reduce((sum, m) => sum + m.weight, 0);
  const leader = media.find((m) => m.weight * 2 > weight);
  const primary = leader
    ? classes[leader.kind]
    : media.length === 3
      ? "Culture Omnivore"
      : null;
  if (!primary) return null;
  const trait = summary.loyal
    ? "Genre Loyalist"
    : summary.curator
      ? "The Curator"
      : summary.deep
        ? "Deep Cut Explorer"
        : null;
  const top = (genre: boolean) =>
    summary.labels
      .filter(
        (l) => l.titles >= 3 && l.units > 0 && (l.axis === "genre") === genre,
      )
      .sort(
        (a, b) =>
          rankPreference(a, b) ||
          (a.axis < b.axis ? -1 : a.axis > b.axis ? 1 : 0),
      )
      .slice(0, 3)
      .map(({ axis, name }) => ({ axis, name }));
  return {
    primary,
    trait,
    mix: media.map(({ kind, titles }) => ({
      kind,
      percent: Math.round((100 * titles) / total),
    })),
    genres: top(true),
    creators: top(false),
  };
}
export type SharedPortrait = NonNullable<ReturnType<typeof sharedPortrait>>;
