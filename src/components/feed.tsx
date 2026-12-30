"use client";
import { topics } from "./community-topics";
import { communities } from "@/modules/discovery-contract";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useRef, useState, useTransition } from "react";
import {
  ArrowDown,
  ArrowUpRight,
  ChevronDown,
  Compass,
  Blend,
  Heart,
  LockKeyhole,
  MessageCircle,
  PenLine,
  Search,
  UsersRound,
  Settings2,
} from "lucide-react";
import { Collapsible } from "radix-ui";
import { FeedTagPicker, catalog, type FeedTag } from "./feed-tag-picker";
import {
  Monogram,
  Options,
  Rule,
  Sheet,
  quiet,
  quietInk,
  quietDanger,
  accent,
  danger,
  paperField,
} from "./ui/editorial";
import type { Feed, Command, Query, attachment } from "@/modules/feed-contract";
import type { z } from "zod";

type Post = Feed["posts"][number];
type Panel = { title: string; id?: string; audience?: Post["audience"] };
type Props = {
  personal?: boolean;
  data: Feed;
  handle: string;
  query: Query;
  attachment?: z.infer<typeof attachment>;
};
const labels = { private: "Only me", mutuals: "Mutuals", members: "Members" };
const actionStyle =
  "inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full bg-foreground/[0.065] px-3.5 text-sm font-bold tabular-nums hover:bg-foreground/15";
function member(id: string) {
  return "/feed?member=" + id;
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
        quietInk +
        " relative has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-focus has-[:focus-visible]:outline-offset-4"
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
  const { Icon, tint } = topics[p.music_kind ?? "movie"];
  const fallback =
    p.music_kind === "artist"
      ? "Artist"
      : p.music_kind === "album"
        ? "Album"
        : "Title";
  return (
    <Link
      href={catalog(p.music_kind ?? "title", id)}
      prefetch={false}
      className="group col-span-full inline-flex min-h-11 w-fit max-w-full items-center gap-2 font-display text-lg leading-tight font-bold tracking-tight sm:col-start-2 xl:col-span-1 xl:col-start-3 xl:max-w-80"
    >
      <span
        className={"grid size-7 shrink-0 place-items-center rounded-lg " + tint}
      >
        <Icon size={18} />
      </span>
      <span className="min-w-0 group-hover:underline">
        {p.title ?? fallback}
        <ArrowUpRight
          aria-hidden="true"
          className="ml-1 inline-block align-[-0.12em] text-muted-foreground"
          size={17}
        />
      </span>
    </Link>
  );
}

export function MemberFeed({
  personal = false,
  data,
  handle,
  query,
  attachment: link,
}: Props) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [feedback, setFeedback] = useState<{
    panel: Panel | null;
    message: string;
    error?: boolean;
  } | null>(null);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [draft, setDraft] = useState("");
  const postForm = useId();
  const [tag, setTag] = useState<FeedTag>();
  const selected: FeedTag | undefined = link ? { attachment: link } : tag;
  const topic = query.community;
  const scope = query.following
    ? "following=yes"
    : query.member
      ? "member=" + query.member
      : "";
  const filter = topic
    ? "community=" + topic
    : query.media
      ? "media=" + query.media
      : "";
  function filtered(base: string, value: string) {
    const params = [base, value].filter(Boolean).join("&");
    return params ? "/feed?" + params : "/feed";
  }
  const [audience, setAudience] = useState<Post["audience"]>("private");
  const focus = useRef<HTMLElement | null>(null);
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const last = data.posts.at(-1);
  const profile = query.member ? data.people[0] : null;
  function open(
    title: string,
    id?: string,
    audience?: Post["audience"],
    trigger?: HTMLElement | null,
  ) {
    if (!panel) {
      const candidate =
        trigger ??
        (document.activeElement?.closest("[role=menu]")
          ? focus.current
          : (document.activeElement as HTMLElement | null));
      focus.current =
        candidate && candidate !== document.body ? candidate : null;
    }
    setFeedback(null);
    setPanel({ title, id, audience });
  }
  function send(c: Command, done?: () => void) {
    if (busy) return;
    setFeedback({ panel, message: "Saving…" });
    function fail(message: string) {
      setFeedback({ panel, message, error: true });
    }
    start(async () => {
      try {
        const response = await fetch("/api/v1/feed", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(c),
        });
        if (!response.ok) {
          fail(
            (await response.json()).error?.message ??
              "Could not save. Try again.",
          );
          return;
        }
        done?.();
        if (c.action === "post") {
          // A reopened composer may already contain a different draft.
          setDraft((current) => (current === c.body ? "" : current));
          setTag((current) => (current === tag ? undefined : current));
          setAudience((current) =>
            current === c.audience ? "private" : current,
          );
        }
        const keepOpen = ["follow", "unfollow", "unblock", "review"].includes(
          c.action,
        );
        if (!keepOpen && panel)
          setPanel((current) => (current === panel ? null : current));
        setFeedback({
          panel: keepOpen ? panel : null,
          message: c.action.startsWith("report")
            ? "Sent for review."
            : c.action === "post"
              ? "Post saved."
              : "Saved.",
        });
        if (c.action === "post") router.replace("/profile?view=posts");
        else if (["block", "leave"].includes(c.action)) router.replace("/feed");
        router.refresh();
      } catch {
        fail("Could not confirm the change. Refresh before trying again.");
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
            className={quietInk + " shrink-0"}
            aria-disabled={busy}
            aria-label={(p.following ? "Unfollow @" : "Follow @") + p.handle}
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
            "/feed?" +
              new URLSearchParams({
                ...link,
                ...(topic ? { community: topic } : {}),
                ...(q ? { q } : {}),
              }),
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
          title="Use letters, numbers or underscores without @."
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
      <div className="max-h-[42dvh] overflow-y-auto px-2 py-2">
        {people.map(person)}
        {!people.length && (
          <p className="py-4 text-sm text-muted-foreground">
            No other members found.
          </p>
        )}
      </div>
    </div>
  );
  const status = feedback && feedback.panel === panel && (
    <p
      role={feedback.error ? "alert" : "status"}
      className={
        "text-sm font-semibold empty:hidden " +
        (feedback.error ? "text-destructive" : "text-muted-foreground")
      }
    >
      {feedback.message}
    </p>
  );
  const privacy = (
    <button
      className={quiet}
      onClick={(e) =>
        open("Privacy & blocks", undefined, undefined, e.currentTarget)
      }
    >
      <Settings2 size={17} />
      Privacy & blocks
    </button>
  );
  const replyCursor = query.olderReply;
  const id = panel?.id ?? "";
  const destructiveCopy =
    panel?.title === "Leave feed"
      ? "Delete your posts, comments, reactions, follows, community memberships and matching picks? Your library and blocks stay intact."
      : panel?.title === "Block member"
        ? "Remove both follows and hide each other’s posts, replies and reactions?"
        : panel?.title === "Delete post"
          ? "Delete this post and all replies?"
          : panel?.title === "Delete reply"
            ? "Delete this reply?"
            : undefined;
  return (
    <div
      className={
        personal
          ? "pt-4"
          : "mb-auto w-full wrap-anywhere sm:-mt-8 lg:[--rail:18rem] xl:[--rail:20rem]"
      }
      onFocusCapture={(e) => {
        if (e.target.closest("button[aria-haspopup=menu]"))
          focus.current = e.target;
      }}
    >
      <header
        className={
          "flex flex-wrap items-center justify-between gap-3 pb-4 sm:gap-2 sm:pb-3 " +
          (personal ? "" : "lg:mr-[calc(var(--rail)+2rem)]")
        }
      >
        {personal ? (
          <h2 ref={headingRef} tabIndex={-1} className="text-3xl">
            My posts
          </h2>
        ) : (
          <h1 ref={headingRef} tabIndex={-1} className="text-4xl sm:text-5xl">
            Feed<span className="text-primary">.</span>
          </h1>
        )}
        {data.joined && (
          <div className="flex flex-wrap items-center gap-2 sm:gap-4">
            {!personal && (
              <button
                className={quiet + " lg:hidden"}
                aria-label="Find members"
                onClick={(e) =>
                  open("Find members", undefined, undefined, e.currentTarget)
                }
              >
                <UsersRound size={17} className="max-[375px]:hidden" />
                Members
              </button>
            )}
            {!personal && data.staff && (
              <button
                className={quiet}
                onClick={(e) =>
                  open("Reports", undefined, undefined, e.currentTarget)
                }
              >
                Reports ({data.reports.length}
                {data.moreReports ? "+" : ""})
              </button>
            )}
            <button
              className={accent + " max-[375px]:px-3"}
              onClick={(e) =>
                open("New post", undefined, undefined, e.currentTarget)
              }
            >
              <PenLine size={17} className="max-[375px]:hidden" />
              {draft || tag ? "Draft" : "New post"}
            </button>
          </div>
        )}
      </header>
      <div className="min-h-0 empty:hidden pb-2">{!panel ? status : null}</div>
      <div aria-busy={busy} className="min-w-0">
        {!data.joined ? (
          <section className="max-w-lg space-y-5 border-t border-foreground/20 pt-6">
            <h2 className="text-3xl">Join the conversation</h2>
            <p className="leading-relaxed text-foreground/90">
              Joining lists @{handle} in the member directory. Your library,
              reviews, diary and Taste stay private. You choose what to post and
              who can see it.
            </p>
            <button
              className={accent}
              aria-disabled={busy}
              onClick={() => send({ action: "join" })}
            >
              Join member feed
            </button>
          </section>
        ) : (
          <div
            className={
              personal
                ? ""
                : "grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_var(--rail)] lg:gap-8"
            }
          >
            <section className="min-w-0">
              <div className="flex flex-col border-y border-foreground/25 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                {!personal && (
                  <nav
                    aria-label="Feed filters"
                    className="flex justify-between gap-3 border-b border-foreground/15 sm:gap-6 sm:border-b-0"
                  >
                    {[
                      [
                        "All",
                        "/feed",
                        !query.member &&
                          !query.following &&
                          !replyCursor &&
                          !topic,
                      ],
                      [
                        "Following",
                        filtered("following=yes", query.media ? filter : ""),
                        !!query.following,
                      ],
                      [
                        "My posts",
                        "/profile?view=posts" +
                          (query.media ? "&" + filter : ""),
                        query.member === data.me,
                      ],
                    ].map(([name, url, active]) => (
                      <Link
                        key={String(name)}
                        aria-current={active ? "page" : undefined}
                        className="inline-flex min-h-11 items-center justify-center max-sm:min-w-11 border-b-[3px] border-transparent px-1 text-sm font-bold text-muted-foreground hover:text-foreground aria-[current]:border-primary aria-[current]:text-foreground sm:min-h-14"
                        href={String(url)}
                      >
                        {name}
                      </Link>
                    ))}
                  </nav>
                )}
                <div className="flex min-w-0 items-center gap-3 py-2.5 sm:py-1.5">
                  <label htmlFor="feed-filter" className="text-sm font-bold">
                    {personal ? "Filter posts" : "Filter feed"}
                  </label>
                  <select
                    id="feed-filter"
                    value={filter}
                    className="min-h-11 min-w-0 flex-1 cursor-pointer rounded-lg border border-foreground/30 bg-background px-2 text-sm font-bold md:w-52 md:flex-none"
                    onChange={(e) => {
                      const v = e.target.value;
                      router.push(
                        personal
                          ? "/profile?view=posts" + (v ? "&" + v : "")
                          : filtered(
                              v.startsWith("community=") ? "" : scope,
                              v,
                            ),
                        { scroll: false },
                      );
                    }}
                  >
                    <option value="">All media</option>
                    {(personal ? ["media"] : ["media", "community"]).map(
                      (mode) => (
                        <optgroup
                          key={mode}
                          label={
                            mode === "media" ? "Tagged media" : "Communities"
                          }
                        >
                          {Object.entries(topics).map(
                            ([key, { name: label }]) => (
                              <option key={key} value={mode + "=" + key}>
                                {label}
                                {mode === "community" ? " feed" : ""}
                              </option>
                            ),
                          )}
                        </optgroup>
                      ),
                    )}
                  </select>
                </div>
              </div>
              {topic && (
                <div className="space-y-1 border-b border-foreground/20 py-4">
                  <h2 className="text-3xl">{topics[topic].name}</h2>
                  <p className="text-sm text-muted-foreground">
                    {data.communityJoined === false ? (
                      <Link
                        className="inline-flex min-h-11 items-center font-bold underline"
                        href="/communities"
                      >
                        Join this community to see its posts
                      </Link>
                    ) : (
                      "Posts from this community shared with all Feed members."
                    )}
                  </p>
                </div>
              )}
              {!personal &&
                query.member &&
                (profile ? (
                  <div className="flex flex-col gap-1 border-b border-foreground/20 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-x-4">
                    <div className="min-w-0 flex-1">{person(profile)}</div>
                    {profile.id !== data.me && (
                      <button
                        className={quietDanger + " w-fit shrink-0"}
                        onClick={(e) =>
                          open(
                            "Block member",
                            profile.id,
                            undefined,
                            e.currentTarget,
                          )
                        }
                      >
                        Block member
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="space-y-2 border-b border-foreground/20 py-6">
                    <p className="text-muted-foreground">Member unavailable.</p>
                    <Link className={quietInk} href="/feed">
                      Back to latest
                    </Link>
                  </div>
                ))}
              {(selected || draft) && (
                <div className="my-4 flex items-center gap-2 rounded-xl border border-foreground/15 bg-surface/75 px-3 py-2 sm:px-4">
                  <Monogram handle={handle} small />
                  <button
                    className="min-h-11 min-w-0 flex-1 cursor-pointer line-clamp-2 text-left text-[15px] text-muted-foreground"
                    onClick={() => open("New post")}
                  >
                    {draft ||
                      (selected
                        ? "Write about this " + selected.attachment.kind + "…"
                        : "What stayed with you?")}
                  </button>
                  <PenLine size={17} aria-hidden className="shrink-0" />
                </div>
              )}
              {data.communityJoined !== false && !data.posts.length && (
                <p className="py-10 text-muted-foreground">
                  {query.media
                    ? "No visible posts tagged with " +
                      topics[query.media].name +
                      " yet."
                    : topic
                      ? "No posts here yet. Tag " +
                        {
                          tv: "a TV show",
                          movie: "a movie",
                          album: "an album",
                          artist: "an artist",
                        }[topic] +
                        " and choose Members to start the conversation."
                      : query.following
                        ? "No posts from people you follow yet."
                        : query.member === data.me
                          ? "You haven’t shared any posts yet."
                          : query.member
                            ? "No visible posts from this member yet."
                            : "No posts to show here yet."}
                </p>
              )}
              {data.posts.map((p) => (
                <article
                  key={p.id}
                  className="border-b border-foreground/20 py-4 sm:py-2"
                >
                  <header className="grid grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-x-2 xl:grid-cols-[2rem_minmax(0,1fr)_auto_auto]">
                    <Monogram small handle={p.handle} />
                    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2">
                      <h2 className="min-w-0 font-sans text-sm font-bold tracking-tight">
                        <Link
                          href={member(p.author)}
                          className="inline-flex min-h-6 items-center sm:min-h-9 hover:underline"
                        >
                          @{p.handle}
                        </Link>
                      </h2>
                      <p className="flex flex-wrap items-center gap-x-1 text-xs font-medium text-muted-foreground">
                        {topic && (
                          <strong>{topics[topic].name} &middot; </strong>
                        )}
                        <time dateTime={p.created} title={p.created}>
                          {date.format(new Date(p.created))} UTC
                        </time>{" "}
                        ·{" "}
                        <span className="inline-flex items-center gap-1 font-semibold">
                          {p.audience === "private" && (
                            <LockKeyhole size={12} aria-hidden />
                          )}
                          {labels[p.audience]}
                        </span>
                      </p>
                    </div>
                    <Reference post={p} />
                    <div className="col-end-[-1] row-start-1">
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
                    </div>
                  </header>
                  <div className="mt-2 sm:mt-0 sm:ml-10">
                    <p className="max-w-[76ch] text-base leading-relaxed whitespace-pre-wrap">
                      {p.body}
                    </p>
                    <Collapsible.Root defaultOpen={!!replyCursor}>
                      <div className="mt-3 flex items-center gap-3 sm:mt-1.5 sm:gap-2">
                        <button
                          className={
                            actionStyle +
                            " aria-pressed:bg-primary/15 aria-pressed:text-destructive aria-pressed:hover:text-destructive"
                          }
                          aria-disabled={busy}
                          aria-pressed={p.liked}
                          aria-label={
                            "Like post by @" +
                            p.handle +
                            ", " +
                            p.hearts +
                            (p.hearts === 1 ? " like" : " likes")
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
                        <Collapsible.Trigger
                          className={
                            actionStyle + " data-[state=open]:bg-primary/25"
                          }
                        >
                          <MessageCircle size={17} />
                          {p.commentCount
                            ? p.commentCount +
                              (p.commentCount === 1 ? " reply" : " replies")
                            : "Reply"}
                        </Collapsible.Trigger>
                      </div>
                      <Collapsible.Content className="mt-3 space-y-2 pb-2">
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
                            readOnly={busy}
                            maxLength={500}
                            className={paperField}
                            placeholder="Add a reply"
                            name="reply"
                          />
                          <button
                            aria-disabled={busy}
                            className={
                              quietInk +
                              " shrink-0 rounded-lg border border-foreground/30 px-4 hover:border-foreground hover:no-underline"
                            }
                          >
                            Send
                          </button>
                        </form>
                        {p.comments.map((c) => (
                          <div
                            key={c.id}
                            className="flex items-start gap-2 border-l-2 border-primary/60 pl-3"
                          >
                            <div className="min-w-0 flex-1">
                              <Link
                                className="inline-flex min-h-11 items-center text-sm font-bold hover:underline"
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
                    (personal ? "/profile?" : "/feed?") +
                    new URLSearchParams({
                      ...(personal
                        ? {
                            view: "posts",
                            ...(query.media ? { media: query.media } : {}),
                          }
                        : query),
                      before: last.created,
                      last: last.id,
                    })
                  }
                >
                  Older posts <ArrowDown size={18} />
                </Link>
              )}
            </section>
            {!personal && (
              <>
                <aside className="hidden space-y-2 border-l border-foreground/15 pl-6 lg:block">
                  <nav
                    aria-label="Community feeds"
                    className="grid grid-cols-2 gap-x-1 gap-y-1 border-b border-foreground/20 pb-3"
                  >
                    <h2 className="col-span-full text-xl">
                      <Link
                        href="/communities"
                        className="flex min-h-11 items-center justify-between hover:underline"
                      >
                        Communities <ArrowUpRight size={18} aria-hidden />
                      </Link>
                    </h2>
                    {communities.map((key) => {
                      const { Icon, tint, name } = topics[key];
                      return (
                        <Link
                          key={key}
                          prefetch={false}
                          href={"/feed?community=" + key}
                          aria-current={topic === key ? "page" : undefined}
                          className="flex min-h-11 items-center gap-2 rounded-lg bg-foreground/5 px-2 text-sm font-bold hover:bg-foreground/10 aria-[current]:bg-primary/15 aria-[current]:ring-1 aria-[current]:ring-foreground/50"
                        >
                          <span
                            className={
                              "grid size-7 place-items-center rounded-full " +
                              tint
                            }
                          >
                            <Icon size={16} aria-hidden />
                          </span>
                          {name}
                        </Link>
                      );
                    })}
                  </nav>
                  <h2 className="flex min-h-11 items-center text-xl">
                    Find members
                  </h2>
                  {directory}
                  <nav
                    aria-label="Discover more"
                    className="border-t border-foreground/20 pt-2"
                  >
                    {[
                      {
                        href: "/communities#matches",
                        label: "Taste matches",
                        hint: "Meet members through shared genres",
                        Icon: Blend,
                      },
                      {
                        href: "/catalog",
                        label: "Search the catalogue",
                        hint: "Find a title or artist to post about",
                        Icon: Compass,
                      },
                    ].map(({ href, label, hint, Icon }) => (
                      <Link
                        key={href}
                        href={href}
                        prefetch={false}
                        className="group flex min-h-11 items-center gap-3 rounded-lg py-2 text-sm hover:bg-foreground/5"
                      >
                        <Icon size={19} aria-hidden className="shrink-0" />
                        <span className="flex-1">
                          <strong className="block group-hover:underline">
                            {label}
                          </strong>
                          <span className="text-xs text-muted-foreground">
                            {hint}
                          </span>
                        </span>
                        <ArrowUpRight size={16} aria-hidden />
                      </Link>
                    ))}
                  </nav>
                  <Rule />
                  {privacy}
                </aside>
                <div className="lg:hidden">{privacy}</div>
              </>
            )}
          </div>
        )}
      </div>
      {panel && (
        <Sheet
          title={panel.title}
          description={destructiveCopy}
          close={() => {
            if (panel.title === "New post" && !draft.trim() && !selected) {
              setAudience("private");
              setDraft("");
            }
            setPanel(null);
            setFeedback(null);
          }}
          returnFocus={() => {
            const target = focus.current?.isConnected
              ? focus.current
              : headingRef.current;
            target?.focus();
          }}
        >
          {status}
          <fieldset
            className="min-w-0 space-y-4 wrap-anywhere"
            aria-busy={busy}
          >
            {panel.title === "Find members" ? (
              <>
                {directory}
                <Rule />
                {privacy}
              </>
            ) : panel.title === "New post" ? (
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <Monogram handle={handle} small />@{handle}
                </div>
                <textarea
                  form={postForm}
                  readOnly={busy && feedback?.panel === panel}
                  autoFocus
                  required
                  maxLength={1500}
                  rows={5}
                  aria-label="Post text"
                  placeholder="What stayed with you?"
                  className={paperField}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                />
                <FeedTagPicker
                  initialCommunity={query.community ?? query.media}
                  selected={selected}
                  disabled={busy && feedback?.panel === panel}
                  change={(next) => {
                    setTag(next);
                    if (link)
                      router.replace(
                        topic ? "/feed?community=" + topic : "/feed",
                        { scroll: false },
                      );
                  }}
                />
                <Rule />
                <form
                  id={postForm}
                  className="flex flex-wrap items-center justify-between gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    send({
                      action: "post",
                      body: draft,
                      audience,
                      attachment: selected?.attachment,
                    });
                  }}
                >
                  <Audience value={audience} change={setAudience} />
                  <button
                    className={accent}
                    disabled={!draft.trim()}
                    aria-disabled={busy}
                  >
                    Post
                  </button>
                </form>
                <p className="text-sm">
                  {audience === "members"
                    ? "Everyone who joined the feed can read this." +
                      (selected
                        ? " Tagged posts also appear in the matching community if you’ve joined it."
                        : "")
                    : audience === "mutuals"
                      ? "Only people you follow who also follow you can read this."
                      : "Only you can read this post."}
                </p>
              </div>
            ) : panel.title === "Privacy & blocks" ? (
              <>
                <p>
                  Blocking removes both follows and hides each other’s posts,
                  replies and reactions.
                </p>
                {data.blocks.map((target) => (
                  <button
                    aria-disabled={busy}
                    key={target}
                    className={quiet + " block"}
                    onClick={() => send({ action: "unblock", id: target })}
                  >
                    Unblock member …{target.slice(-6)}
                  </button>
                ))}
                <Rule />
                <button
                  className={quietDanger}
                  onClick={() => open("Leave feed")}
                >
                  Leave and erase activity
                </button>
              </>
            ) : panel.title === "Reports" ? (
              <>
                {!data.reports.length && (
                  <p className="text-muted-foreground">Queue clear.</p>
                )}
                {data.reports.map((r) => (
                  <div
                    className="space-y-2 border-t border-foreground/20 py-3"
                    key={r.id}
                  >
                    <blockquote className="border-l-2 border-foreground/30 pl-3 text-foreground/90">
                      {r.excerpt}
                    </blockquote>
                    <p className="text-sm text-muted-foreground">
                      Reason · {r.reason}
                    </p>
                    <div className="flex gap-4">
                      {(["hide", "dismiss"] as const).map((decision) => (
                        <button
                          aria-disabled={busy}
                          key={decision}
                          className={
                            (decision === "hide" ? quietDanger : quietInk) +
                            " capitalize"
                          }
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
                <button className={accent} aria-disabled={busy}>
                  Save audience
                </button>
                <p className="text-sm text-muted-foreground">
                  Changing to Members can also show a tagged post in a community
                  you joined before posting.
                </p>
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
                <label className="block space-y-2 font-bold">
                  What should moderators review?
                  <textarea
                    className={paperField + " font-normal"}
                    required
                    readOnly={busy && feedback?.panel === panel}
                    name="reason"
                    maxLength={300}
                  />
                </label>
                <p className="text-sm text-muted-foreground">
                  Moderators receive this text and your reason, even across
                  audience and block settings.
                </p>
                <button className={accent} aria-disabled={busy}>
                  Send report
                </button>
              </form>
            ) : (
              <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  className={quietInk}
                  onClick={() => {
                    setPanel(null);
                    setFeedback(null);
                  }}
                >
                  Cancel
                </button>
                <button
                  aria-disabled={busy}
                  className={danger}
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
              </div>
            )}
          </fieldset>
        </Sheet>
      )}
    </div>
  );
}
