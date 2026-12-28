import type { ITunesAlbum, ITunesArtist } from "@/modules/itunes-contract";

// Normalization only affects search order. IDs and display strings stay intact.
function words(value: string) {
  return value
    .normalize("NFKD")
    .toLowerCase()
    .replace(/\p{M}/gu, "")
    .replace(/[\u2019']/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

export function rankArtists(items: ITunesArtist[], query: string) {
  const q = words(query);
  const score = (name: string) =>
    name === q ? 2 : name.startsWith(q + " ") ? 1 : 0;
  return items.sort((a, b) => score(words(b.name)) - score(words(a.name)));
}

function titleFor(q: string, credit: string) {
  if (!credit) return null;
  if (q === credit) return "";
  if (q.startsWith(credit + " ")) return q.slice(credit.length + 1);
  if (q.endsWith(" " + credit)) return q.slice(0, -credit.length - 1);
  return null;
}

export function albumSearch(query: string) {
  const q = words(query);
  function match(item: ITunesAlbum) {
    const credit = words(item.artistCredit ?? "");
    const title = words(item.name.replace(/\s+-\s+(Single|EP)$/i, ""));
    const remainder = titleFor(q, credit);
    const single = /\s+-\s+Single$/i.test(item.name) || item.trackCount === 1;
    const format = single ? 0 : /\s+-\s+EP$/i.test(item.name) ? 1 : 2;
    let relevance = 0;
    if (remainder && remainder === title) relevance = 6;
    else if (title === q) relevance = 5;
    else if (remainder && title.startsWith(remainder + " ")) relevance = 4;
    else if (remainder === "") relevance = 3;
    else if (title.startsWith(q + " ")) relevance = 2;
    else if (remainder !== null) relevance = 1;
    return {
      remainder,
      relevance,
      format,
      single,
      exact: title === q || title === remainder,
    };
  }
  return {
    rank(items: ITunesAlbum[]) {
      return items
        .map((item) => ({ item, ...match(item) }))
        .sort((a, b) => b.relevance - a.relevance || b.format - a.format)
        .map(({ item }) => item);
    },
    // Never infer the ID of a guest from a composite credit. Only expand
    // one unambiguous, whole credit returned by Apple.
    expansion(items: ITunesAlbum[]) {
      const ids = new Set<string>();
      for (const item of items) {
        const { remainder, exact, single } = match(item);
        if (!single && (exact || remainder === "")) return;
        if (item.artistId && remainder !== null) ids.add(item.artistId);
      }
      return ids.size === 1 ? [...ids][0] : undefined;
    },
    relevant(item: ITunesAlbum) {
      const { remainder, relevance } = match(item);
      return remainder === "" || (remainder !== null && relevance >= 4);
    },
    accepts(name: string) {
      return titleFor(q, words(name)) !== null;
    },
  };
}
