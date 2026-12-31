"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowDown, RefreshCw } from "lucide-react";
import { feedData, type Feed, type Query } from "@/modules/feed-contract";
import { quietInk } from "./ui/editorial-styles";
import { PostSkeletons } from "./feed-loading";

type Post = Feed["posts"][number];
export function pageParams(query: Query, after?: Post) {
  const params = new URLSearchParams(query);
  if (after) {
    params.set("before", after.created);
    params.set("last", after.id);
  }
  return params.toString();
}

export async function readPage(
  params: string,
  viewer: string,
  signal?: AbortSignal,
) {
  const response = await fetch("/api/v1/feed?" + params, {
    cache: "no-store",
    signal,
  });
  if (!response.ok) throw new Error("Feed unavailable");
  const page = feedData.parse((await response.json()).data);
  if (page.me !== viewer || !page.joined)
    throw new Error("Feed session changed");
  return page;
}

export function appendPage(posts: Post[], page: Feed) {
  const seen = new Set(posts.map((post) => post.id));
  const added = page.posts.filter((post) => {
    if (seen.has(post.id)) return false;
    seen.add(post.id);
    return true;
  });
  // Never observe the same cursor repeatedly if the server returns no new rows.
  return { posts: posts.concat(added), more: page.more && added.length > 0 };
}

export function useFeedPages(source: Feed, query: Query) {
  const scope = pageParams(query);
  const [state, setState] = useState({
    revision: 0,
    source,
    scope,
    posts: source.posts,
    more: source.more,
  });
  // Discard old rows synchronously on a filter, account or server snapshot change.
  if (state.source !== source || state.scope !== scope)
    setState({
      revision: state.revision + 1,
      source,
      scope,
      posts: source.posts,
      more: source.more,
    });
  const append = useCallback(
    (page: Feed) => {
      setState((current) =>
        current.source === source && current.scope === scope
          ? { ...current, ...appendPage(current.posts, page) }
          : current,
      );
    },
    [scope, source],
  );
  // Re-read the slice containing a changed post without discarding later pages,
  // scroll position or open reply forms.
  async function refreshPost(id: string) {
    const index = state.posts.findIndex((post) => post.id === id);
    if (index < 0) return;
    const page = await readPage(
      pageParams(query, state.posts[index - 1]),
      source.me,
    );
    const updated = page.posts.find((post) => post.id === id);
    setState((current) =>
      current.source === source && current.scope === scope
        ? {
            ...current,
            posts: updated
              ? current.posts.map((post) => (post.id === id ? updated : post))
              : current.posts.filter((post) => post.id !== id),
          }
        : current,
    );
  }
  return {
    revision: state.revision,
    posts: state.posts,
    more: state.more,
    append,
    refreshPost,
  };
}

// Key this boundary by viewer and cursor. Each request belongs to one boundary.
export function MorePosts({
  params,
  viewer,
  append,
}: {
  params: string;
  viewer: string;
  append: (page: Feed) => void;
}) {
  const target = useRef<HTMLAnchorElement>(null);
  const request = useRef<AbortController | null>(null);
  const [phase, setPhase] = useState<"idle" | "loading" | "error">("idle");
  useEffect(() => () => request.current?.abort(), []);
  const load = useCallback(async () => {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setPhase("loading");
    try {
      const page = await readPage(params, viewer, controller.signal);
      if (!controller.signal.aborted) append(page);
    } catch {
      if (controller.signal.aborted) return;
      request.current = null;
      setPhase("error");
    }
  }, [params, viewer, append]);
  useEffect(() => {
    if (
      phase !== "idle" ||
      !target.current ||
      !("IntersectionObserver" in window)
    )
      return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) void load();
      },
      { rootMargin: "0px 0px 420px" },
    );
    observer.observe(target.current);
    return () => observer.disconnect();
  }, [phase, load]);
  return (
    <div>
      <div role="status">
        {phase === "loading" && (
          <>
            <span className="sr-only">Loading older posts…</span>
            <PostSkeletons />
          </>
        )}
        {phase === "error" && (
          <p className="pt-4 text-center text-sm text-muted-foreground">
            Couldn’t load older posts.
          </p>
        )}
      </div>
      <a
        ref={target}
        href={"/feed?" + params}
        className={quietInk + " w-full py-3"}
        aria-disabled={phase === "loading"}
        onClick={(e) => {
          if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
          e.preventDefault();
          void load();
        }}
      >
        {phase === "error" ? (
          <>
            <RefreshCw size={16} aria-hidden /> Try again
          </>
        ) : phase === "loading" ? (
          "Loading…"
        ) : (
          <>
            Older posts <ArrowDown size={16} aria-hidden />
          </>
        )}
      </a>
    </div>
  );
}
