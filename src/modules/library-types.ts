import type { Title } from "./culture-types";
import type { ReviewRoute } from "./feed-contract";

export type LibraryEntry = {
  rating: number | null;
  review: string | null;
  reviewRepeat?: boolean;
  canRepeat?: boolean;
  reviewAudience?: ReviewRoute | null;
  spoiler: boolean;
  favourite: boolean;
  watchlist: boolean;
};
export type UpdatedEntry = LibraryEntry &
  Pick<Title, "average" | "ratingCount">;
export type Collection = { id: string; name: string; included: boolean };
export type LibraryRow = LibraryEntry & {
  title: Title | (Omit<Title, "kind"> & { kind: "album"; artists?: string[] });
  diaryId: string | null;
  loggedAt: string | null;
  date: string | null;
  note: string | null;
};
export type LibraryPage = {
  items: LibraryRow[];
  total: number;
  collections: Collection[];
  page: number;
  pages: number;
};
export type LibraryDetail = { entry: LibraryEntry; collections: Collection[] };
