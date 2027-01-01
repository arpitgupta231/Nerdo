import { Star } from "lucide-react";
import type { Feed } from "@/modules/feed-contract";

type Post = Pick<Feed["posts"][number], "body" | "review">;

export function PostBody({ body, review }: Post) {
  const text = (
    <p className="max-w-[68ch] leading-relaxed whitespace-pre-wrap wrap-anywhere">
      {body}
    </p>
  );
  if (!review) return text;
  return (
    <div className="min-w-0 space-y-1">
      <div className="flex flex-wrap items-center gap-2 text-sm font-bold">
        Review
        {review.rating !== null && (
          <span className="inline-flex items-center gap-1 tabular-nums">
            <Star size={16} className="fill-primary" aria-hidden />
            <span className="sr-only">Rated </span>
            {review.rating} / 5
          </span>
        )}
        {review.repeat && (
          <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
            {review.kind === "album" ? "Relistened" : "Rewatched"}
          </span>
        )}
      </div>
      {review.spoiler ? (
        <details key={body}>
          <summary className="min-h-11 w-fit cursor-pointer py-3 text-sm font-bold underline-offset-4 hover:underline">
            Reveal spoiler review
          </summary>
          {text}
        </details>
      ) : (
        text
      )}
    </div>
  );
}
