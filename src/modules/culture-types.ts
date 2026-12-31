export type CreditRef = { id: string; name: string };
export type TitleInput = {
  externalId: string;
  kind: "movie" | "tv";
  title: string;
  overview: string;
  poster: string | null;
  backdrop: string | null;
  date: string | null;
  originalLanguage?: string;
  genreRefs?: CreditRef[];
  directorRefs?: CreditRef[];
  genres: string[];
  directors: string[];
  cast: string[];
};
export type Title = Omit<
  TitleInput,
  "externalId" | "originalLanguage" | "genreRefs" | "directorRefs"
> & {
  id: string;
  average: number | null;
  ratingCount: number;
};
