import { via } from "@/lib/return-route";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getViewer } from "@/modules/viewer";
import { tasteFor } from "@/modules/taste-repository";
import { Button } from "@/components/ui/button";

export const metadata = { title: "My taste" };
function Affinities({
  heading,
  items,
}: {
  heading: string;
  items: { id?: string; name: string; score: number }[];
}) {
  const positive = items.filter((item) => item.score > 0).slice(0, 6);
  return (
    <section className="min-w-0 rounded-3xl border-2 bg-white p-6 shadow-[4px_4px_0_var(--foreground)]">
      <h2 className="mb-6 text-3xl">{heading}</h2>
      {positive.length === 0 ? (
        <p className="text-muted-foreground">
          No strong preferences yet. Rate a few more titles to fill this in.
        </p>
      ) : (
        <ol className="space-y-5">
          {positive.map((item) => (
            <li key={item.id ?? "legacy:" + item.name}>
              <div className="flex justify-between gap-4 font-bold">
                <span className="wrap-anywhere">{item.name}</span>
                <span className="tabular-nums">{item.score.toFixed(2)}</span>
              </div>
              <div
                aria-hidden
                className="mt-2 h-3 overflow-hidden rounded-full bg-background"
              >
                <div
                  className="h-full rounded-full bg-primary"
                  style={{
                    width: (100 * item.score) / positive[0].score + "%",
                  }}
                />
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
export default async function Taste() {
  const target = "/taste";
  const viewer = await getViewer();
  if (!viewer) redirect(via("/login", target));
  if (!viewer.profile) redirect(via("/onboarding", target));
  const taste = await tasteFor(viewer.id);
  return (
    <article className="mx-auto w-full max-w-4xl space-y-8">
      <header>
        <p className="mb-2 font-bold">@{viewer.profile.username} · Only you</p>
        <h1 className="text-5xl sm:text-7xl">
          Your taste<span className="text-primary">.</span>
        </h1>
      </header>
      <div className="flex flex-wrap gap-x-8 gap-y-4 border-y-2 py-5">
        {(
          [
            ["ratings", taste.ratings],
            ["favourites", taste.favourites],
            ["diary", taste.viewings],
          ] as const
        ).map(([key, n]) => (
          <Link
            key={key}
            href={"/library?view=" + key}
            className="flex items-baseline gap-2 font-bold hover:underline"
          >
            <span className="font-display text-3xl">{n}</span>
            {key === "diary" ? "viewings" : key}
          </Link>
        ))}
      </div>
      {taste.ratings + taste.viewings + taste.favourites === 0 ? (
        <div className="space-y-5">
          <h2 className="text-3xl">What’s the last thing you watched?</h2>
          <p>
            Log it in your diary, give it a rating or mark it as a favourite.
            Your favourite genres and directors will appear here.
          </p>
          <Button asChild>
            <Link href="/catalog">Find a title</Link>
          </Button>
        </div>
      ) : (
        <>
          <div className="grid gap-6 sm:grid-cols-2">
            <Affinities heading="Top genres" items={taste.genres} />
            <Affinities heading="Top directors" items={taste.directors} />
          </div>
          <p className="max-w-prose text-sm text-muted-foreground">
            Higher ratings, favourites and repeat viewings add points. Low
            ratings subtract points. Each title splits its points among its
            genres and separately among its credited directors. Only positive
            scores appear here.
          </p>
        </>
      )}
    </article>
  );
}
