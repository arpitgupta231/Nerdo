import type { Feed } from "./feed-contract";

export type Person = Feed["people"][number];

export type PeopleSearch = {
  participating: boolean;
  people: Person[];
};

// Only exact handle characters are accepted; optional @ and case are normalized.
// A blank query does not turn this endpoint into a directory export.
export function normalizePeopleQuery(value: string): string | undefined {
  const query = value.trim();
  if (!/^@?[A-Za-z0-9_]{1,24}$/.test(query)) return;
  return query.replace(/^@/, "").toLowerCase();
}
