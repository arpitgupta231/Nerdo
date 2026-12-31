"use client";
import { useState } from "react";
import { Remote } from "./remote";
import type { RevisionPage } from "@/modules/review-repository";

const replaced = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
});

function HistoryLoading() {
  return (
    <div
      role="status"
      className="space-y-2 border-l-2 border-primary/30 pl-3 motion-safe:animate-pulse"
    >
      <span className="sr-only">Loading review history…</span>
      <div aria-hidden className="h-3 w-36 rounded bg-foreground/10" />
      <div aria-hidden className="h-4 w-4/5 rounded bg-foreground/10" />
    </div>
  );
}

export function ReviewHistory({ id }: { id: string }) {
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(1);
  return (
    <details
      className="mt-1 text-sm"
      onToggle={(e) => setOpen(e.currentTarget.open)}
    >
      <summary className="w-fit min-h-11 cursor-pointer py-3 font-bold underline-offset-4 hover:underline">
        Review history
      </summary>
      {open && (
        <Remote<RevisionPage>
          path={"library/reviews?id=" + id + "&page=" + page}
          loading={<HistoryLoading />}
        >
          {({ items, more }) => (
            <div className="space-y-3 border-l-2 border-primary/50 pl-3">
              {!items.length && (
                <p className="text-muted-foreground">
                  No earlier versions saved.
                </p>
              )}
              {items.map((r) => (
                <div key={r.id}>
                  <p className="mb-1 text-xs font-semibold text-muted-foreground">
                    Replaced{" "}
                    <time dateTime={r.replacedAt}>
                      {replaced.format(new Date(r.replacedAt))}
                    </time>
                  </p>
                  {r.spoiler ? (
                    <details>
                      <summary className="min-h-11 cursor-pointer py-3 font-semibold underline-offset-4 hover:underline">
                        Reveal spoiler
                      </summary>
                      <p className="whitespace-pre-wrap wrap-anywhere">
                        {r.review}
                      </p>
                    </details>
                  ) : (
                    <p className="whitespace-pre-wrap wrap-anywhere">
                      {r.review}
                    </p>
                  )}
                </div>
              ))}
              <div className="flex flex-wrap gap-x-4 font-bold">
                {page > 1 && (
                  <button
                    type="button"
                    className="min-h-11 cursor-pointer underline underline-offset-4"
                    onClick={() => setPage(page - 1)}
                  >
                    Newer edits
                  </button>
                )}
                {more && (
                  <button
                    type="button"
                    className="min-h-11 cursor-pointer underline underline-offset-4"
                    onClick={() => setPage(page + 1)}
                  >
                    Older edits
                  </button>
                )}
              </div>
            </div>
          )}
        </Remote>
      )}
    </details>
  );
}
