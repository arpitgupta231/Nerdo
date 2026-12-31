"use client";
import { useState } from "react";
import { Remote } from "./remote";
import type { RevisionPage } from "@/modules/review-repository";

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
                      {new Date(r.replacedAt).toLocaleString()}
                    </time>
                  </p>
                  {r.spoiler ? (
                    <details>
                      <summary className="min-h-11 cursor-pointer py-3 font-semibold">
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
                    className="min-h-11 underline"
                    onClick={() => setPage(page - 1)}
                  >
                    Newer edits
                  </button>
                )}
                {more && (
                  <button
                    className="min-h-11 underline"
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
