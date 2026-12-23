"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Heart, MessageCircle, ArrowDown, PenLine } from "lucide-react";
import { Button } from "./ui/button";
import type { Feed, Command, Query, attachment } from "@/modules/feed-contract";
import type { z } from "zod";

const card =
  "min-w-0 rounded-2xl border-2 bg-white p-4 shadow-[4px_4px_0_var(--foreground)] sm:p-5";
const action =
  "inline-flex min-h-11 cursor-pointer items-center gap-2 font-bold hover:underline underline-offset-4";
const control = "min-w-0 min-h-11 rounded-xl border-2 bg-white p-2";
const field = control + " w-full";
const labels = { private: "Only me", mutuals: "Mutuals", members: "Members" };
type Audience = keyof typeof labels;
const choices = Object.entries(labels).map(([value, label]) => (
  <option key={value} value={value}>
    {label}
  </option>
));
function member(id: string) {
  return "/feed?member=" + id;
}
function catalog(kind: string, id: string) {
  return kind === "title"
    ? "/catalog/" + id
    : "/catalog/music/" + kind + "/" + id;
}

export function MemberFeed({
  data,
  handle,
  query,
  attachment: link,
}: {
  data: Feed;
  handle: string;
  query: Query;
  attachment?: z.infer<typeof attachment>;
}) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [notice, setNotice] = useState("");
  const last = data.posts.at(-1);
  const profile = query.member ? data.people[0] : null;
  function send(c: Command, form?: HTMLFormElement) {
    if (busy) return;
    setNotice("");
    start(async () => {
      try {
        const response = await fetch("/api/v1/feed", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(c),
        });
        if (!response.ok) {
          setNotice((await response.json()).error.message);
          return;
        }
        form?.reset();
        if (form?.closest("details")) form.closest("details")!.open = false;
        setNotice(
          c.action.startsWith("report")
            ? "Sent for review."
            : c.action === "post"
              ? "Post saved."
              : "Saved.",
        );
        if (c.action === "post" || c.action === "block" || c.action === "leave")
          router.replace("/feed");
        router.refresh();
      } catch {
        setNotice("Could not confirm the change. Refresh before trying again.");
      }
    });
  }
  function report(id: string, comment = false) {
    return (
      <details>
        <summary className="min-h-11 cursor-pointer py-3 text-sm font-bold">
          Report{comment ? " comment" : ""}
        </summary>
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            send(
              {
                action: comment ? "reportComment" : "report",
                id,
                reason: String(new FormData(e.currentTarget).get("reason")),
              },
              e.currentTarget,
            );
          }}
        >
          <label className="block">
            What should moderators review?
            <textarea
              className={field}
              required
              name="reason"
              maxLength={300}
            />
          </label>
          <p className="text-sm">
            Moderators receive this text and your reason, even across audience
            and block settings.
          </p>
          <Button size="sm">Send report</Button>
        </form>
      </details>
    );
  }
  function person(p: Feed["people"][number]) {
    return (
      <div
        key={p.id}
        className="flex flex-wrap items-center justify-between gap-x-3 py-1"
      >
        <Link className={action + " min-w-0"} href={member(p.id)}>
          @{p.handle}
        </Link>
        {p.id !== data.me && (
          <button
            className={action + " text-sm"}
            onClick={() =>
              send({ action: p.following ? "unfollow" : "follow", id: p.id })
            }
          >
            {p.following ? "Unfollow" : "Follow"}
          </button>
        )}
        {p.mutual && <span className="text-sm">Mutual</span>}
      </div>
    );
  }
  return (
    <div className="mx-auto -mt-4 mb-auto w-full max-w-5xl space-y-5 wrap-anywhere">
      <header className="flex flex-wrap items-end justify-between gap-2 border-b-2 pb-4">
        <h1 className="text-5xl sm:text-6xl">
          Feed<span className="text-primary">.</span>
        </h1>
        <span className="font-bold">@{handle}</span>
      </header>
      <p
        role="status"
        className="sticky top-2 z-10 w-fit rounded-lg bg-foreground px-3 py-1 text-sm text-background empty:hidden"
      >
        {busy ? "Saving…" : notice}
      </p>
      <p id="reply-audience" className="sr-only">
        Replies follow the post audience, which the author may change.
      </p>
      <fieldset disabled={busy} className="min-w-0">
        {!data.joined ? (
          <section className={card + " max-w-xl space-y-4"}>
            <h2 className="text-3xl">Join the conversation</h2>
            <p>
              Joining lists @{handle} in the member directory. Your library,
              reviews, diary and Taste stay private. Only posts you choose to
              share appear to others.
            </p>
            <Button onClick={() => send({ action: "join" })}>
              Join member feed
            </Button>
          </section>
        ) : (
          <div className="grid items-start gap-3 lg:gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
            <aside className="min-w-0 lg:space-y-3 lg:col-start-2 lg:row-start-1">
              <details
                key={query.q ?? "directory"}
                open={!!query.q}
                className={card + " max-lg:py-1"}
              >
                <summary className="min-h-11 cursor-pointer py-2 font-display text-xl font-bold">
                  Find members
                </summary>
                <form
                  action="/feed"
                  className="flex gap-2 py-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    router.push(
                      "/feed?" +
                        new URLSearchParams({
                          ...link,
                          q: String(new FormData(e.currentTarget).get("q")),
                        }),
                    );
                  }}
                >
                  <input
                    className={field}
                    aria-label="Search handles"
                    name="q"
                    placeholder="Handle"
                    autoCapitalize="none"
                    spellCheck={false}
                    maxLength={24}
                    pattern="[a-z0-9_]+"
                    required
                    defaultValue={query.q}
                  />
                  <Button size="sm" className="shrink-0 whitespace-nowrap">
                    Find
                  </Button>
                </form>
                <div className="max-h-40 divide-y overflow-y-auto px-2 py-1 lg:max-h-96">
                  {data.people.map(person)}
                  {!data.people.length && <p>No matching members.</p>}
                </div>
              </details>
              <details className="px-2">
                <summary className="min-h-11 cursor-pointer py-3 text-sm font-bold">
                  Privacy & blocks
                </summary>
                <p className="text-sm">
                  Mutuals follow one another. Blocking removes both follows and
                  hides each other’s posts, replies and reactions.
                </p>
                {data.blocks.map((id) => (
                  <button
                    key={id}
                    className={action}
                    onClick={() => send({ action: "unblock", id })}
                  >
                    Unblock member …{id.slice(-6)}
                  </button>
                ))}
                <button
                  className={action + " text-destructive"}
                  onClick={() => {
                    if (
                      confirm(
                        "Delete your feed posts, comments, reactions and follows? Your library and blocks stay intact.",
                      )
                    )
                      send({ action: "leave" });
                  }}
                >
                  Leave and erase activity
                </button>
              </details>
              {data.staff && (
                <details className={card}>
                  <summary className="min-h-11 cursor-pointer py-2 font-display text-xl font-bold">
                    Reports ({data.reports.length}
                    {data.moreReports ? "+" : ""})
                  </summary>
                  {!data.reports.length && <p>Queue clear.</p>}
                  {data.reports.map((r) => (
                    <div className="space-y-2 border-t py-3" key={r.id}>
                      <blockquote>{r.excerpt}</blockquote>
                      <p>Reason · {r.reason}</p>
                      <div className="flex gap-3">
                        {(["hide", "dismiss"] as const).map((decision) => (
                          <button
                            key={decision}
                            className={action}
                            onClick={() =>
                              send({ action: "review", decision, id: r.id })
                            }
                          >
                            {decision === "hide" ? "Hide" : "Dismiss"}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </details>
              )}
            </aside>
            <section className="min-w-0 space-y-5 lg:col-start-1 lg:row-start-1">
              {!query.member && !query.olderReply && !query.before && (
                <form
                  key={link?.id ?? "text"}
                  className={card + " space-y-3"}
                  onSubmit={(e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    send(
                      {
                        action: "post",
                        body: String(f.get("body")),
                        audience: f.get("audience") as Audience,
                        attachment: link,
                      },
                      e.currentTarget,
                    );
                  }}
                >
                  <label
                    className="flex items-center gap-2 font-display text-xl font-bold"
                    htmlFor="thought"
                  >
                    <PenLine size={20} />
                    New post
                  </label>
                  {link && (
                    <div className="flex flex-wrap justify-between gap-2">
                      <Link
                        className={action + " underline"}
                        href={catalog(link.kind, link.id)}
                      >
                        Linked {link.kind} ↗
                      </Link>
                      <Link className={action} href="/feed">
                        Remove link
                      </Link>
                    </div>
                  )}
                  <textarea
                    id="thought"
                    className={
                      field + " min-h-24 resize-y bg-background/60 p-3"
                    }
                    name="body"
                    placeholder="What stayed with you?"
                    required
                    maxLength={1500}
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <select
                      aria-label="Post audience"
                      className={control + " font-bold"}
                      name="audience"
                      defaultValue="private"
                    >
                      {choices}
                    </select>
                    <Button>Post</Button>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {link
                      ? "Your words and the catalogue link only."
                      : "To link a title, choose Write a post on its Discover page."}
                  </p>
                </form>
              )}
              <nav
                aria-label="Feed filters"
                className="flex flex-wrap gap-5 border-b-2"
              >
                <Link
                  className={
                    action +
                    " aria-[current]:underline decoration-primary decoration-4"
                  }
                  aria-current={
                    !query.olderReply && !query.following && !query.member
                      ? "page"
                      : undefined
                  }
                  href="/feed"
                >
                  Latest
                </Link>
                <Link
                  className={
                    action +
                    " aria-[current]:underline decoration-primary decoration-4"
                  }
                  aria-current={query.following ? "page" : undefined}
                  href="/feed?following=yes"
                >
                  Following
                </Link>
                <Link
                  className={
                    action +
                    " aria-[current]:underline decoration-primary decoration-4"
                  }
                  aria-current={query.member === data.me ? "page" : undefined}
                  href={member(data.me)}
                >
                  My posts
                </Link>
              </nav>
              {query.member &&
                (profile ? (
                  <div className={card}>
                    {person(profile)}
                    {profile.id !== data.me && (
                      <button
                        className={action + " text-destructive"}
                        onClick={() => {
                          if (
                            confirm(
                              "Block this member and remove both follows?",
                            )
                          )
                            send({ action: "block", id: profile.id });
                        }}
                      >
                        Block member
                      </button>
                    )}
                  </div>
                ) : (
                  <p>Member unavailable.</p>
                ))}
              {!data.posts.length && <p>No posts to show here yet.</p>}
              {data.posts.map((p) => (
                <article key={p.id} className={card + " space-y-3"}>
                  <header className="flex flex-wrap items-center justify-between gap-x-3">
                    <h2 className="min-w-0 text-2xl">
                      <Link className={action} href={member(p.author)}>
                        @{p.handle}
                      </Link>
                    </h2>
                    <span className="text-sm text-muted-foreground">
                      <time dateTime={p.created}>
                        {p.created.slice(0, 16).replace("T", " ")} UTC
                      </time>{" "}
                      · {labels[p.audience]}
                    </span>
                  </header>
                  {(p.title_id || p.music_id) && (
                    <Link
                      className={action + " rounded-lg bg-primary/20 px-3"}
                      href={catalog(
                        p.music_kind ?? "title",
                        p.music_id ?? p.title_id!,
                      )}
                    >
                      {p.title ??
                        (p.music_kind === "artist" ? "Artist" : "Album")}{" "}
                      ↗
                    </Link>
                  )}
                  <p className="text-lg leading-relaxed whitespace-pre-wrap">
                    {p.body}
                  </p>
                  <div className="flex flex-wrap items-start gap-x-5 border-t pt-1">
                    <button
                      className={action}
                      aria-pressed={p.liked}
                      aria-label={
                        "Like post by @" + p.handle + ", " + p.hearts + " likes"
                      }
                      onClick={() =>
                        send({
                          action: p.liked ? "unheart" : "heart",
                          id: p.id,
                        })
                      }
                    >
                      <Heart
                        size={19}
                        className={p.liked ? "fill-primary" : ""}
                      />
                      {p.hearts}
                    </button>
                    <a className={action} href={"#reply-" + p.id}>
                      <MessageCircle size={19} />
                      {p.commentCount}{" "}
                      {p.commentCount === 1 ? "reply" : "replies"}
                    </a>
                    {p.author === data.me ? (
                      <details>
                        <summary className="min-h-11 cursor-pointer py-3 text-sm font-bold">
                          Manage
                        </summary>
                        <form
                          className="flex flex-wrap gap-2"
                          onSubmit={(e) => {
                            e.preventDefault();
                            send({
                              action: "audience",
                              id: p.id,
                              audience: new FormData(e.currentTarget).get(
                                "audience",
                              ) as Audience,
                            });
                          }}
                        >
                          <select
                            aria-label="Change audience"
                            name="audience"
                            className={control}
                            defaultValue={p.audience}
                          >
                            {choices}
                          </select>
                          <Button size="sm">Save audience</Button>
                        </form>
                        <button
                          className={action + " text-destructive"}
                          onClick={() => {
                            if (confirm("Delete post and all replies?"))
                              send({ action: "delete", id: p.id });
                          }}
                        >
                          Delete post
                        </button>
                      </details>
                    ) : (
                      report(p.id)
                    )}
                  </div>
                  {p.audience === "mutuals" && (
                    <p className="text-sm text-muted-foreground">
                      Replies follow the post audience. The author can change it
                      later.
                    </p>
                  )}
                  {query.olderReply ? (
                    <Link className={action} href="/feed">
                      Back to latest posts
                    </Link>
                  ) : (
                    p.moreReplies && <p>Latest 30 replies</p>
                  )}
                  {p.comments.map((c) => (
                    <div key={c.id} className="border-l-4 border-primary pl-3">
                      <Link className={action} href={member(c.author)}>
                        @{c.handle}
                      </Link>
                      <p className="whitespace-pre-wrap">{c.body}</p>
                      {c.author === data.me ? (
                        <button
                          className={action + " text-sm"}
                          onClick={() =>
                            send({ action: "removeComment", id: c.id })
                          }
                        >
                          Delete reply
                        </button>
                      ) : (
                        report(c.id, true)
                      )}
                    </div>
                  ))}
                  {p.moreReplies && (
                    <Link
                      className={action}
                      href={"/feed?olderReply=" + p.comments.at(-1)!.id}
                    >
                      Older replies
                    </Link>
                  )}
                  <form
                    className="flex flex-wrap gap-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      send(
                        {
                          action: "comment",
                          id: p.id,
                          body: String(
                            new FormData(e.currentTarget).get("reply"),
                          ),
                        },
                        e.currentTarget,
                      );
                    }}
                  >
                    <input
                      id={"reply-" + p.id}
                      className={field + " flex-1 basis-32"}
                      name="reply"
                      required
                      maxLength={500}
                      aria-label={"Reply to @" + p.handle}
                      placeholder="Add a reply"
                      aria-describedby="reply-audience"
                    />
                    <Button size="sm" variant="outline">
                      Reply
                    </Button>
                  </form>
                </article>
              ))}
              {data.more && last && (
                <Link
                  className={action}
                  href={
                    "/feed?" +
                    new URLSearchParams({
                      ...query,
                      before: last.created,
                      last: last.id,
                    })
                  }
                >
                  Older posts <ArrowDown size={18} />
                </Link>
              )}
            </section>
          </div>
        )}
      </fieldset>
    </div>
  );
}
