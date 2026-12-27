import { genres, type Genre } from "./discovery-contract";
import { discoveryFor } from "./discovery-repository";
import { tasteFor } from "./taste-repository";

// These hints stay on the owner's page. Only an explicit selection is persisted.
export function suggestedGenres(
  ranked: { name: string; score: number }[],
): Genre[] {
  const selected = new Set<Genre>();
  for (const { name, score } of ranked) {
    if (score <= 0) continue;
    const choice = genres.find(
      (g) => g.toLowerCase() === name.trim().toLowerCase(),
    );
    if (choice) selected.add(choice);
    if (selected.size === 5) break;
  }
  return [...selected];
}

export async function discoveryPage(me: string) {
  const data = await discoveryFor(me);
  // Optional hints must never block leaving a community or disabling matching.
  const suggestions = data.participating
    ? await tasteFor(me).then(
        (taste) => suggestedGenres(taste.genres),
        () => [],
      )
    : [];
  return { data, suggestions };
}
