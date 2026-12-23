"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import {
  ArrowDown,
  ArrowUpRight,
  ChevronDown,
  Clapperboard,
  Disc3,
  Heart,
  LockKeyhole,
  MessageCircle,
  PenLine,
  Search,
  UsersRound,
  Settings2,
} from "lucide-react";
import { Popover, Collapsible } from "radix-ui";
import {
  Monogram,
  Options,
  Rule,
  Sheet,
  quiet,
  accent,
  paperField,
} from "./ui/editorial";
import type { Feed, Command, Query, attachment } from "@/modules/feed-contract";
import type { z } from "zod";

type Post = Feed["posts"][number];
type Panel = { title: string; id?: string; audience?: Post["audience"] };
type Props = {
  data: Feed;
  handle: string;
  query: Query;
  attachment?: z.infer<typeof attachment>;
};
const labels = { private: "Only me", mutuals: "Mutuals", members: "Members" };
function member(id: string) {
  return "/feed?member=" + id;
}
function catalog(kind: string, id: string) {
  return kind === "title"
    ? "/catalog/" + id
    : "/catalog/music/" + kind + "/" + id;
}
const date = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "UTC",
});

export function Audience({
  value,
  change,
}: {
  value: Post["audience"];
  change: (v: Post["audience"]) => void;
}) {
  return (
    <label
      className={
        quiet +
        " relative text-foreground focus-within:outline-2 focus-within:outline-offset-2"
      }
    >
      {value === "private" ? (
        <LockKeyhole size={15} />
      ) : (
        <UsersRound size={16} />
      )}
      {labels[value]} <ChevronDown size={15} />
      <select
        aria-label="Post audience"
        className="absolute inset-0 w-full cursor-pointer opacity-0"
        name="audience"
        value={value}
        onChange={(e) => change(e.target.value as Post["audience"])}
      >
        {Object.entries(labels).map(([v, name]) => (
          <option key={v} value={v}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
}

function Reference({ post: p }: { post: Post }) {
  const id = p.title_id ?? p.music_id;
  if (!id) return null;
  const Icon = p.music_kind ? Disc3 : Clapperboard;
  return (
    <Link
      href={catalog(p.music_kind ?? "title", id)}
      prefetch={false}
      className="group mt-1 mb-2 inline-flex max-w-full items-center gap-2.5 font-display text-xl font-bold tracking-tight sm:text-2xl"
    >
      <span
        className={
          "grid size-8 shrink-0 place-items-center rounded-md " +
          (p.music_kind ? "bg-[#c8dcd5]" : "bg-[#ffda91]")
        }
      >
        <Icon size={18} />
      </span>
      <span className="group-hover:underline">
        {p.title ?? (p.music_kind === "artist" ? "Artist" : "Album")}
      </span>
      <ArrowUpRight className="shrink-0 text-muted-foreground" size={17} />
    </Link>
  );
}

export function MemberFeed({ data, handle, query, attachment: link }: Props) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [panel, setPanel] = useState<Panel | null>(null);
  const [draft, setDraft] = useState("");
  const [audience, setAudience] = useState<Post["audience"]>("private");
  const focus = useRef<HTMLElement | null>(null);
  const last = data.posts.at(-1);
  const profile = query.member ? data.people[0] : null;
  function open(title: string, id?: string, audience?: Post["audience"]) {
    if (!panel)
      focus.current = document.activeElement?.closest("[role=menu]")
        ? focus.current
        : (document.activeElement as HTMLElement);
    setError("");
    setPanel({ title, id, audience });
  }
  function send(c: Command, done?: () => void) {
    if (busy) return;
    setNotice("");
    setError("");
    start(async () => {
      try {
        const response = await fetch("/api/v1/feed", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(c),
        });
        if (!response.ok) {
          setError(
            (await response.json()).error?.message ??
              "Could not save. Try again.",
          );
          return;
        }
        done?.();
        if (c.action === "post") {
          setDraft("");
          setAudience("private");
        }
        if (!["follow", "unfollow", "unblock", "review"].includes(c.action))
          setPanel(null);
        setNotice(
          c.action.startsWith("report")
            ? "Sent for review."
            : c.action === "post"
              ? "Post saved."
              : "Saved.",
        );
        if (["post", "block", "leave"].includes(c.action))
          router.replace("/feed");
        router.refresh();
      } catch {
        setError("Could not confirm the change. Refresh before trying again.");
      }
    });
  }
  function person(p: Feed["people"][number]) {
    return (
      <div key={p.id} className="flex items-center justify-between gap-2 py-1">
        <Link
          onClick={() => setPanel(null)}
          className="flex min-h-11 min-w-0 items-center gap-2.5 text-sm font-bold hover:underline"
          href={member(p.id)}
        >
          <Monogram handle={p.handle} small />
          <span className="min-w-0">
            @{p.handle}
            {p.mutual && (
              <small className="block text-muted-foreground">Mutual</small>
            )}
          </span>
        </Link>
        {p.id !== data.me && (
          <button
            className={quiet + " shrink-0 text-foreground"}
            onClick={() =>
              send({ action: p.following ? "unfollow" : "follow", id: p.id })
            }
          >
            {p.following ? "Unfollow" : "Follow"}
          </button>
        )}
      </div>
    );
  }
  const people = data.people.filter((p) => p.id !== data.me);
  const directory = (
    <div className="space-y-3">
      <form
        className="relative"
        onSubmit={(e) => {
          e.preventDefault();
          const q = String(new FormData(e.currentTarget).get("q"))
            .trim()
            .toLowerCase();
          router.push(
            "/feed?" + new URLSearchParams({ ...link, ...(q ? { q } : {}) }),
            { scroll: false },
          );
        }}
      >
        <input
          key={query.q}
          type="search"
          name="q"
          autoCapitalize="none"
          spellCheck={false}
          defaultValue={query.q}
          pattern="[A-Za-z0-9_]*"
          maxLength={24}
          className={paperField + " pr-11 text-sm"}
          aria-label="Search handles"
          placeholder="Search by handle"
        />
        <button
          aria-label="Find"
          className="absolute top-0 right-0 grid size-11 cursor-pointer place-items-center"
        >
          <Search size={18} />
        </button>
      </form>
      <div className="max-h-[42dvh] overflow-y-auto px-1">
        {people.map(person)}
        {!people.length && (
          <p className="py-4 text-sm">No other members found.</p>
        )}
      </div>
    </div>
  );
  const status = (
    <p
      role="status"
      className={
        "text-sm font-semibold empty:hidden " +
        (error ? "text-destructive" : "text-muted-foreground")
      }
    >
      {busy ? "Saving…" : error || notice}
    </p>
  );
  const privacy = (
    <button className={quiet} onClick={() => open("Privacy & blocks")}>
      <Settings2 size={17} />
      Privacy & blocks
    </button>
  );
  const replyCursor = query.olderReply;
  const id = panel?.id ?? "";
  return (
    <div
      className="mx-auto -mt-4 mb-auto w-full max-w-5xl wrap-anywhere sm:-mt-6"
      onFocusCapture={(e) => {
        if (e.target.closest("button[aria-haspopup=menu]"))
          focus.current = e.target;
      }}
    >
      <header className="flex flex-wrap items-center justify-between gap-2 pb-3 lg:mr-[22rem]">
        <h1 className="text-[2.75rem] max-[375px]:text-4xl sm:text-6xl">
          Feed<span className="text-primary">.</span>
        </h1>
        {data.joined && (
          <div className="flex flex-wrap items-center gap-2 sm:gap-4">
            <button
              className={quiet + " lg:hidden"}
              aria-label="Find members"
              onClick={() => open("Find members")}
            >
              <UsersRound size={17} className="max-[375px]:hidden" />
              Members
            </button>
            {data.staff && (
              <button className={quiet} onClick={() => open("Reports")}>
                Reports ({data.reports.length}
                {data.moreReports ? "+" : ""})
              </button>
            )}
            <button
              className={accent + " max-[375px]:px-3"}
              onClick={() => open("New post")}
            >
              <PenLine size={17} className="max-[375px]:hidden" />
              {draft ? "Draft" : "New post"}
            </button>
          </div>
        )}
      </header>
      {!panel && status}
      <fieldset disabled={busy} className="min-w-0">
        {!data.joined ? (
          <section className="max-w-lg space-y-5 border-t pt-6">
            <h2 className="text-3xl">Join the conversation</h2>
            <p>
              Joining lists @{handle} in the member directory. Your library,
              reviews, diary and Taste stay private. You choose what to post and
              who can see it.
            </p>
            <button className={accent} onClick={() => send({ action: "join" })}>
              Join member feed
            </button>
          </section>
        ) : (
          <div className="grid items-start gap-12 lg:grid-cols-[minmax(0,1fr)_17rem] lg:gap-20">
            <section className="min-w-0">
              <nav
                aria-label="Feed filters"
                className="flex gap-5 border-b border-foreground/25 sm:gap-8"
              >
                {[
                  [
                    "Latest",
                    "/feed",
                    !query.member && !query.following && !replyCursor,
                  ],
                  ["Following", "/feed?following=yes", !!query.following],
                  ["My posts", member(data.me), query.member === data.me],
                ].map(([name, url, active]) => (
                  <Link
                    key={String(name)}
                    aria-current={active ? "page" : undefined}
                    className="inline-flex min-h-11 items-center border-b-[3px] border-transparent text-sm font-bold text-muted-foreground hover:text-foreground aria-[current]:border-primary aria-[current]:text-foreground sm:text-base"
                    href={String(url)}
                  >
                    {name}
                  </Link>
                ))}
              </nav>
              {query.member &&
                (profile ? (
                  <div className="border-b border-black/15 py-3">
                    {person(profile)}
                    {profile.id !== data.me && (
                      <button
                        className={quiet + " text-destructive"}
                        onClick={() => open("Block member", profile.id)}
                      >
                        Block member
                      </button>
                    )}
                  </div>
                ) : (
                  <p>Member unavailable.</p>
                ))}
              {(link || draft) && (
                <div className="my-4 flex items-center gap-2 rounded-xl border border-foreground/15 bg-white/60 px-3 py-2 sm:px-4">
                  <Monogram handle={handle} small />
                  <button
                    className="min-h-11 min-w-0 flex-1 cursor-pointer line-clamp-2 text-left text-[15px] text-muted-foreground"
                    onClick={() => open("New post")}
                  >
                    {draft ||
                      (link
                        ? "Write about this " + link.kind + "…"
                        : "What stayed with you?")}
                  </button>
                  <Popover.Root>
                    <Popover.Trigger
                      className={quiet + " size-11"}
                      aria-label="How to link a title"
                    >
                      <Clapperboard size={19} />
                    </Popover.Trigger>
                    <Popover.Portal>
                      <Popover.Content
                        collisionPadding={14}
                        sideOffset={6}
                        className="z-30 max-w-64 rounded-xl border border-black/15 bg-white p-4 text-sm shadow-lg"
                      >
                        Open a title in Discover and choose Write a post to
                        attach it.
                        <Link href="/catalog" className={quiet + " flex"}>
                          Discover titles <ArrowUpRight size={16} />
                        </Link>
                      </Popover.Content>
                    </Popover.Portal>
                  </Popover.Root>
                </div>
              )}
              {!data.posts.length && (
                <p className="py-10 text-muted-foreground">
                  No posts to show here yet.
                </p>
              )}
              {data.posts.map((p) => (
                <article
                  key={p.id}
                  className="border-b border-foreground/20 pt-4 pb-2 sm:pt-5"
                >
                  <header className="flex items-center gap-3">
                    <Monogram handle={p.handle} />
                    <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-3">
                      <h2 className="min-w-0 text-lg tracking-tight">
                        <Link
                          href={member(p.author)}
                          className="hover:underline"
                        >
                          @{p.handle}
                        </Link>
                      </h2>
                      <p className="text-xs font-medium text-muted-foreground">
                        <time dateTime={p.created} title={p.created}>
                          {date.format(new Date(p.created))} UTC
                        </time>{" "}
                        · {labels[p.audience]}
                      </p>
                    </div>
                    <Options
                      label={"Post options for @" + p.handle}
                      items={
                        p.author === data.me
                          ? [
                              {
                                name: "Change audience",
                                choose: () =>
                                  open("Change audience", p.id, p.audience),
                              },
                              {
                                name: "Delete post",
                                danger: true,
                                choose: () => open("Delete post", p.id),
                              },
                            ]
                          : [
                              {
                                name: "Report post",
                                choose: () => open("Report post", p.id),
                              },
                              {
                                name: "Block member",
                                danger: true,
                                choose: () => open("Block member", p.author),
                              },
                            ]
                      }
                    />
                  </header>
                  <div className="mt-2 sm:ml-[3.25rem]">
                    <Reference post={p} />
                    <p className="text-[17px] leading-[1.6] whitespace-pre-wrap sm:text-lg">
                      {p.body}
                    </p>
                    <Collapsible.Root defaultOpen={!!replyCursor}>
                      <div className="mt-1 flex items-center gap-6">
                        <button
                          className={quiet + " aria-pressed:text-[#af3818]"}
                          aria-pressed={p.liked}
                          aria-label={
                            "Like post by @" +
                            p.handle +
                            ", " +
                            p.hearts +
                            " likes"
                          }
                          onClick={() =>
                            send({
                              action: p.liked ? "unheart" : "heart",
                              id: p.id,
                            })
                          }
                        >
                          <Heart
                            size={18}
                            fill={p.liked ? "currentColor" : "none"}
                          />
                          {p.hearts}
                        </button>
                        <Collapsible.Trigger className={quiet}>
                          <MessageCircle size={17} />
                          {p.commentCount
                            ? p.commentCount +
                              (p.commentCount === 1 ? " reply" : " replies")
                            : "Reply"}
                        </Collapsible.Trigger>
                      </div>
                      <Collapsible.Content className="space-y-3 pb-4">
                        <p className="text-xs text-muted-foreground">
                          Replies follow the post audience. The author can
                          change it later.
                        </p>
                        <form
                          className="flex gap-2"
                          onSubmit={(e) => {
                            e.preventDefault();
                            const f = e.currentTarget;
                            send(
                              {
                                action: "comment",
                                id: p.id,
                                body: String(new FormData(f).get("reply")),
                              },
                              () => f.reset(),
                            );
                          }}
                        >
                          <input
                            aria-label={"Reply to @" + p.handle}
                            required
                            maxLength={500}
                            className={paperField}
                            placeholder="Add a reply"
                            name="reply"
                          />
                          <button className={quiet}>Send</button>
                        </form>
                        {p.comments.map((c) => (
                          <div
                            key={c.id}
                            className="flex items-start gap-2 border-l-2 border-primary/60 pl-3"
                          >
                            <div className="min-w-0 flex-1">
                              <Link
                                className="text-sm font-bold hover:underline"
                                href={member(c.author)}
                              >
                                @{c.handle}
                              </Link>
                              <p className="whitespace-pre-wrap">{c.body}</p>
                            </div>
                            <Options
                              label={"Reply options for @" + c.handle}
                              items={
                                c.author === data.me
                                  ? [
                                      {
                                        name: "Delete reply",
                                        danger: true,
                                        choose: () =>
                                          open("Delete reply", c.id),
                                      },
                                    ]
                                  : [
                                      {
                                        name: "Report comment",
                                        choose: () =>
                                          open("Report comment", c.id),
                                      },
                                    ]
                              }
                            />
                          </div>
                        ))}
                        {p.moreReplies && (
                          <Link
                            className={quiet}
                            href={"/feed?olderReply=" + p.comments.at(-1)!.id}
                          >
                            Older replies
                          </Link>
                        )}
                      </Collapsible.Content>
                    </Collapsible.Root>
                  </div>
                </article>
              ))}
              {data.more && last && (
                <Link
                  className={quiet}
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
            <aside className="hidden space-y-5 lg:block">
              <h2 className="flex min-h-11 items-center border-b border-foreground/25 text-xl">
                Find members
              </h2>
              {directory}
              <Rule />
              {privacy}
            </aside>
            <div className="lg:hidden">{privacy}</div>
          </div>
        )}
      </fieldset>
      {panel && (
        <Sheet
          key={panel.title}
          title={panel.title}
          close={() => {
            setPanel(null);
            setError("");
          }}
          returnFocus={() => focus.current?.focus()}
        >
          {status}
          <fieldset className="min-w-0 space-y-4 wrap-anywhere" disabled={busy}>
            {panel.title === "Find members" ? (
              <>
                {directory}
                <Rule />
                {privacy}
              </>
            ) : panel.title === "New post" ? (
              <form
                className="space-y-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  send({
                    action: "post",
                    body: draft,
                    audience,
                    attachment: link,
                  });
                }}
              >
                <div className="flex items-center gap-2">
                  <Monogram handle={handle} small />@{handle}
                </div>
                <textarea
                  required
                  maxLength={1500}
                  rows={5}
                  aria-label="Post text"
                  placeholder="What stayed with you?"
                  className={paperField}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                />
                {link ? (
                  <div className="flex justify-between">
                    <Link className={quiet} href={catalog(link.kind, link.id)}>
                      Linked {link.kind} ↗
                    </Link>
                    <Link className={quiet} href="/feed">
                      Remove link
                    </Link>
                  </div>
                ) : (
                  <p className="text-sm">
                    To link a title, open it in Discover and choose Write a
                    post.
                  </p>
                )}
                <Rule />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Audience value={audience} change={setAudience} />
                  <button className={accent} disabled={!draft.trim()}>
                    Post
                  </button>
                </div>
                <p className="text-sm">
                  {audience === "members"
                    ? "Everyone who joined the feed can read this."
                    : audience === "mutuals"
                      ? "Only people you follow who also follow you can read this."
                      : "Only you can read this post."}
                </p>
              </form>
            ) : panel.title === "Privacy & blocks" ? (
              <>
                <p>
                  Blocking removes both follows and hides each other’s posts,
                  replies and reactions.
                </p>
                {data.blocks.map((target) => (
                  <button
                    key={target}
                    className={quiet + " block"}
                    onClick={() => send({ action: "unblock", id: target })}
                  >
                    Unblock member …{target.slice(-6)}
                  </button>
                ))}
                <Rule />
                <button
                  className={quiet + " text-destructive"}
                  onClick={() => open("Leave feed")}
                >
                  Leave and erase activity
                </button>
              </>
            ) : panel.title === "Reports" ? (
              <>
                {!data.reports.length && <p>Queue clear.</p>}
                {data.reports.map((r) => (
                  <div className="space-y-2 border-t py-3" key={r.id}>
                    <blockquote>{r.excerpt}</blockquote>
                    <p>Reason · {r.reason}</p>
                    <div className="flex gap-4">
                      {(["hide", "dismiss"] as const).map((decision) => (
                        <button
                          key={decision}
                          className={quiet + " capitalize"}
                          onClick={() =>
                            send({ action: "review", decision, id: r.id })
                          }
                        >
                          {decision}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </>
            ) : panel.title === "Change audience" ? (
              <form
                className="flex flex-wrap justify-between gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  send({
                    action: "audience",
                    id,
                    audience: new FormData(e.currentTarget).get(
                      "audience",
                    ) as Post["audience"],
                  });
                }}
              >
                <select
                  className={paperField}
                  aria-label="Change audience"
                  name="audience"
                  defaultValue={panel.audience}
                >
                  {Object.entries(labels).map(([v, label]) => (
                    <option key={v} value={v}>
                      {label}
                    </option>
                  ))}
                </select>
                <button className={accent}>Save audience</button>
              </form>
            ) : panel.title.startsWith("Report") ? (
              <form
                className="space-y-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  send({
                    action:
                      panel.title === "Report post"
                        ? "report"
                        : "reportComment",
                    id,
                    reason: String(new FormData(e.currentTarget).get("reason")),
                  });
                }}
              >
                <label>
                  What should moderators review?
                  <textarea
                    className={paperField}
                    required
                    name="reason"
                    maxLength={300}
                  />
                </label>
                <p className="text-sm">
                  Moderators receive this text and your reason, even across
                  audience and block settings.
                </p>
                <button className={accent}>Send report</button>
              </form>
            ) : (
              <>
                <p>
                  {panel.title === "Leave feed"
                    ? "Delete your posts, comments, reactions and follows? Your library and blocks stay intact."
                    : panel.title === "Block member"
                      ? "Remove both follows and hide each other’s posts, replies and reactions?"
                      : panel.title === "Delete post"
                        ? "Delete this post and all replies?"
                        : "Delete this reply?"}
                </p>
                <button
                  className={
                    accent + " bg-destructive text-white hover:bg-destructive"
                  }
                  onClick={() =>
                    send(
                      panel.title === "Leave feed"
                        ? { action: "leave" }
                        : {
                            action:
                              panel.title === "Block member"
                                ? "block"
                                : panel.title === "Delete post"
                                  ? "delete"
                                  : "removeComment",
                            id,
                          },
                    )
                  }
                >
                  {panel.title}
                </button>
              </>
            )}
          </fieldset>
        </Sheet>
      )}
    </div>
  );
}
