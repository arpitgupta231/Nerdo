export type TitleInput = {
  externalId: string;
  kind: "movie" | "tv";
  title: string;
  overview: string;
  poster: string | null;
  backdrop: string | null;
  date: string | null;
  genres: string[];
  directors: string[];
  cast: string[];
};
export type Title = Omit<TitleInput, "externalId"> & {
  id: string;
  average: number | null;
  ratingCount: number;
};
