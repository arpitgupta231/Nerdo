"use client";
import { communityPresentation, topics } from "./community-topics";
import {
  communityHref,
  type CommunityRecord,
} from "@/modules/community-contract";
import type { Community } from "@/modules/discovery-contract";
import { memberProfilePath } from "@/modules/people-contract";
import { CommunityInfo } from "./communities";
import {
  audienceLabels,
  enableFeedParticipation,
} from "@/lib/feed-participation";
import { formatSocialTime } from "@/lib/social-time";
import Link from "next/link";
import Image from "next/image";
import { PostBody } from "./post-body";
import { useRouter } from "next/navigation";
import { useId, useRef, useState, useTransition } from "react";
import {
  ArrowDown,
  ArrowUpRight,
  ChevronDown,
  Heart,
  LockKeyhole,
  MessageCircle,
  PenLine,
  SlidersHorizontal,
  UsersRound,
  Settings2,
} from "lucide-react";
import { Collapsible } from "radix-ui";
import { MorePosts, pageParams, useFeedPages } from "./feed-pages";
import { FeedSections } from "./feed-sections";
import {
  FeedTagPicker,
  catalog,
  tagKindLabel,
  type FeedTag,
} from "./feed-tag-picker";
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
  joinedCommunities?: readonly Community[];
  communityDirectory?: readonly CommunityRecord[];
  communityRecord?: CommunityRecord;
  handle: string;
  query: Query;
  attachment?: z.infer<typeof attachment>;
};
const actionStyle =
  "inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full px-3 text-sm font-bold tabular-nums text-muted-foreground transition-colors hover:bg-foreground/10 hover:text-foreground aria-disabled:cursor-wait";

export function Audience({
  value,
  change,
  disabled = false,
}: {
  value: Post["audience"];
  change: (v: Post["audience"]) => void;
  disabled?: boolean;
}) {
  return (
    <label className="relative inline-flex min-h-11 items-center gap-2 rounded-lg border border-foreground/25 bg-surface px-3 text-sm font-bold focus-within:outline-2 focus-within:outline-focus">
      {value === "private" ? (
        <LockKeyhole size={15} aria-hidden />
      ) : (
        <UsersRound size={16} aria-hidden />
      )}
      <span className="sr-only">Post audience</span>
      <select
        aria-label="Post audience"
        name="audience"
        value={value}
        disabled={disabled}
        className="min-h-11 cursor-pointer appearance-none bg-transparent pr-6 font-bold"
        onChange={(e) => change(e.target.value as Post["audience"])}
      >
        {Object.entries(audienceLabels).map(([v, name]) => (
          <option key={v} value={v}>
            {name}
          </option>
        ))}
      </select>
      <ChevronDown
        aria-hidden
        size={15}
        className="pointer-events-none absolute right-3"
      />
    </label>
  );
}

type PostDestination = "feed" | Community;

export function canPostTo(
  destination: PostDestination,
  joined: readonly Community[],
  audience: Post["audience"],
) {
  return (
    destination === "feed" ||
    (joined.includes(destination) && audience === "members")
  );
}

export function PostDestinationPicker({
  value,
  joined,
  change,
  disabled = false,
  communityDirectory = [],
}: {
  value: PostDestination;
  joined: readonly Community[];
  change: (next: PostDestination) => void;
  disabled?: boolean;
  communityDirectory?: readonly CommunityRecord[];
}) {
  return (
    <label className="relative flex min-w-0 w-fit max-w-full min-h-11 items-center gap-2 rounded-lg border border-foreground/25 bg-surface px-3 text-sm">
      <span className="shrink-0 font-semibold text-muted-foreground">
        Post to
      </span>
      <select
        aria-label="Post destination"
        value={value}
        disabled={disabled}
        className="min-h-11 min-w-0 cursor-pointer appearance-none bg-transparent pr-6 font-bold"
        onChange={(e) => change(e.target.value as PostDestination)}
      >
        <option value="feed">Feed</option>
        {joined.map((key) => (
          <option key={key} value={key}>
            {communityPresentation(key, communityDirectory).name}
          </option>
        ))}
        {value !== "feed" && !joined.includes(value) && (
          <option value={value} disabled>
            {communityPresentation(value, communityDirectory).name} (not joined)
          </option>
        )}
      </select>
      <ChevronDown
        aria-hidden
        size={15}
        className="pointer-events-none absolute right-3"
      />
    </label>
  );
}

function PostCommunity({
  post,
  topic,
  directory,
}: {
  post: Post;
  topic?: string;
  directory: readonly CommunityRecord[];
}) {
  if (post.destination === "feed") return null;
  const slug = post.community?.slug ?? post.destination ?? topic;
  if (!slug) return null;
  const name =
    post.community?.title ?? communityPresentation(slug, directory).name;
  return (
    <Link
      href={communityHref(slug)}
      prefetch={false}
      className="group inline-flex min-h-6 min-w-0 max-w-full items-baseline gap-1.5 text-left font-bold tracking-normal underline-offset-4 hover:underline"
    >
      <span
        aria-hidden
        className="shrink-0 text-xs font-medium text-muted-foreground"
      >
        in
      </span>
      <span className="min-w-0 underline decoration-primary/60 underline-offset-4 group-hover:decoration-primary">
        {name}
      </span>
    </Link>
  );
}

function Reference({ post: p }: { post: Post }) {
  const id = p.title_id ?? p.itunes_id ?? p.music_id;
  if (!id) return null;
  const { Icon, tint } = topics[p.review?.kind ?? p.music_kind ?? "movie"];
  const href = catalog(
    p.itunes_id
      ? p.music_kind === "artist"
        ? "itunes-artist"
        : "itunes-album"
      : (p.music_kind ?? "title"),
    id,
  );
  if (p.review) {
    const { kind, date, poster, artists } = p.review;
    const label = { movie: "Movie", tv: "TV show", album: "Album" }[kind];
    return (
      <Link
        href={href}
        prefetch={false}
        className="group mb-3 flex max-w-[68ch] items-center gap-3 rounded-xl border border-foreground/20 bg-surface p-2.5 transition-colors hover:border-foreground/60 focus-visible:outline-2 focus-visible:outline-focus"
      >
        {kind !== "album" && poster ? (
          <Image
            src={poster}
            alt=""
            width={44}
            height={66}
            unoptimized
            className="h-[66px] w-11 shrink-0 rounded-md object-cover"
          />
        ) : (
          <span
            className={
              "grid size-12 shrink-0 place-items-center rounded-lg " + tint
            }
          >
            <Icon size={25} aria-hidden />
          </span>
        )}
        <span className="min-w-0 flex-1 wrap-anywhere">
          <span className="block text-xs font-semibold text-muted-foreground">
            {[label, date?.slice(0, 4), ...artists].filter(Boolean).join(" · ")}
          </span>
          <span className="block font-display text-lg leading-tight font-bold tracking-tight group-hover:underline">
            {p.title ?? label}
          </span>
        </span>
        <ArrowUpRight
          size={18}
          aria-hidden
          className="shrink-0 text-muted-foreground"
        />
      </Link>
    );
  }
  const fallback =
    p.music_kind === "artist"
      ? "Artist"
      : p.music_kind === "album"
        ? "Album"
        : "Title";
  return (
    <Link
      href={href}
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
  joinedCommunities = [],
  communityDirectory = [],
  communityRecord,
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
    postId?: string;
  } | null>(null);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [draft, setDraft] = useState("");
  const postForm = useId();
  const [tag, setTag] = useState<FeedTag>();
  const selected: FeedTag | undefined = link ? { attachment: link } : tag;
  const topic = query.community;
  const showRail = !personal && !!topic;
  const topicPath = topic ? communityHref(topic) : "/feed";
  const topicName = (slug: string) =>
    communityPresentation(slug, communityDirectory).name;
  const scope = query.following
    ? "following=yes"
    : query.member
      ? "member=" + query.member
      : "";
  const filter = query.media ? "media=" + query.media : "";
  function filtered(base: string, value: string) {
    const params = [base, value].filter(Boolean).join("&");
    return params ? "/feed?" + params : "/feed";
  }
  const [audience, setAudience] = useState<Post["audience"]>("private");
  const [postDestination, setPostDestination] = useState<PostDestination>(
    topic && joinedCommunities.includes(topic) ? topic : "feed",
  );
  const postReady = canPostTo(postDestination, joinedCommunities, audience);
  const focus = useRef<HTMLElement | null>(null);
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const continuous = !personal && !topic && !query.member && !query.olderReply;
  const pages = useFeedPages(data, query);
  const posts = continuous ? pages.posts : data.posts;
  const last = posts.at(-1);
  const nextPage = last ? pageParams(query, last) : "";
  const profile = query.member && data.joined ? data.people[0] : null;
  const topicJoined = !!(data.joined && data.communityJoined);
  const postsVisible = data.joined && (!topic || topicJoined);
  function open(
    title: string,
    id?: string,
    audience?: Post["audience"],
    trigger?: HTMLElement | null,
  ) {
    if (!panel) {
      if (title === "New post" && !draft.trim() && !selected) {
        setPostDestination(
          topic && joinedCommunities.includes(topic) ? topic : "feed",
        );
        setAudience("private");
      }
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
  function send(
    c:
      | Command
      | (Extract<Command, { action: "post" }> & {
          destination: PostDestination;
        }),
    done?: () => void,
  ) {
    if (busy) return;
    const postId =
      continuous &&
      !panel &&
      (c.action === "heart" || c.action === "unheart" || c.action === "comment")
        ? c.id
        : undefined;
    setFeedback({ panel, postId, message: "Saving…" });
    function fail(message: string) {
      setFeedback({ panel, postId, message, error: true });
    }
    start(async () => {
      try {
        if (c.action === "post" && !data.joined) {
          // Only an intentional first post enrolls its author. Opening Feed,
          // a composer or profile never sends a membership request.
          if (!(await enableFeedParticipation())) {
            fail(
              "Could not enable member participation. Refresh before trying again.",
            );
            return;
          }
          router.refresh();
        }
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
          setPostDestination("feed");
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
          postId,
          message: c.action.startsWith("report")
            ? "Sent for review."
            : c.action === "post"
              ? "Post saved."
              : "Saved.",
        });
        const changed =
          continuous && c.action === "removeComment"
            ? posts.find((p) => p.comments.some((reply) => reply.id === c.id))
                ?.id
            : postId;
        if (changed) {
          try {
            await pages.refreshPost(changed);
            return;
          } catch {
            // A saved write must not be submitted again if the read failed.
            router.refresh();
            return;
          }
        }
        if (
          continuous &&
          (c.action === "report" || c.action === "reportComment")
        )
          return;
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
          href={memberProfilePath(p.handle)}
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
  const sections = (
    <FeedSections
      active={
        topic
          ? "communities"
          : query.following
            ? "following"
            : !query.member && !query.olderReply
              ? "all"
              : undefined
      }
      allHref={filtered("", filter)}
      followingHref={filtered("following=yes", filter)}
      joinedCommunities={joinedCommunities}
      activeCommunity={topic}
      communityDirectory={communityDirectory}
    />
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
      className={
        continuous
          ? quiet + " size-11 rounded-full hover:bg-foreground/10"
          : quiet
      }
      title="Privacy & blocks"
      onClick={(e) =>
        open("Privacy & blocks", undefined, undefined, e.currentTarget)
      }
    >
      <Settings2 aria-hidden size={continuous ? 20 : 17} />
      <span className={continuous ? "sr-only" : undefined}>
        Privacy & blocks
      </span>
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
          ? posts.find((post) => post.id === id)?.review
            ? "Delete this post and all replies? The review will stay private in your Library."
            : "Delete this post and all replies?"
          : panel?.title === "Delete reply"
            ? "Delete this reply?"
            : undefined;
  return (
    <div
      className={
        personal
          ? "pt-6 sm:pt-4"
          : "-mt-4 mx-auto mb-auto w-full wrap-anywhere sm:-mt-6 " +
            (showRail
              ? "max-w-6xl lg:[--rail:18rem] xl:[--rail:20rem]"
              : "max-w-3xl")
      }
      onFocusCapture={(e) => {
        if (e.target.closest("button[aria-haspopup=menu]"))
          focus.current = e.target;
      }}
    >
      <header
        className={
          "flex flex-wrap items-center justify-between gap-3 pb-5 sm:gap-2 sm:pb-3 " +
          (showRail ? "lg:mr-[calc(var(--rail)+2rem)]" : "")
        }
      >
        {personal ? (
          <h2 ref={headingRef} tabIndex={-1} className="text-3xl">
            My posts
          </h2>
        ) : (
          <h1 ref={headingRef} tabIndex={-1} className="text-4xl sm:text-5xl">
            {topic ? topicName(topic) : "Feed"}
            <span className="text-primary">.</span>
          </h1>
        )}
        <div className="flex flex-wrap items-center gap-2 sm:gap-4">
          {continuous && data.joined && privacy}
          {!personal && data.joined && data.staff && (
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
      </header>
      <div className="min-h-0 empty:hidden pb-2">
        {!panel && !feedback?.postId ? status : null}
      </div>
      <div aria-busy={busy} className="min-w-0">
        <div
          className={
            showRail
              ? "grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_var(--rail)] lg:gap-8"
              : ""
          }
        >
          <section className="min-w-0">
            <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-3 border-y border-foreground/20">
              {!personal && sections}
              {!topic && (
                <div className="flex w-full min-w-0 items-center gap-2 sm:w-auto sm:min-w-48">
                  <SlidersHorizontal
                    size={16}
                    aria-hidden
                    className="shrink-0 text-muted-foreground"
                  />
                  <label
                    htmlFor="feed-filter"
                    className="shrink-0 text-xs font-bold text-muted-foreground"
                  >
                    {personal ? "Filter posts" : "Filter feed"}
                  </label>
                  <select
                    id="feed-filter"
                    value={filter}
                    className="min-h-11 min-w-0 flex-1 cursor-pointer bg-transparent text-base sm:text-sm font-bold"
                    onChange={(e) => {
                      const v = e.target.value;
                      router.push(
                        personal
                          ? "/profile?view=posts" + (v ? "&" + v : "")
                          : filtered(scope, v),
                        { scroll: false },
                      );
                    }}
                  >
                    <option value="">All media</option>
                    {Object.entries(topics).map(([key, { name: label }]) => (
                      <option key={key} value={"media=" + key}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
            {topic && (
              <div className="space-y-2 border-b border-foreground/20 py-5 sm:space-y-1 sm:py-4">
                <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                  Community / {topicName(topic)}
                </p>
                <p className="text-sm text-muted-foreground">
                  {topicJoined
                    ? "Posts shared with members of this community."
                    : "Join this community to see its posts and take part in the discussion."}
                </p>
                <div className="pt-3 lg:hidden">
                  <CommunityInfo
                    compact
                    topic={topic}
                    record={communityRecord}
                    joined={topicJoined}
                    participating={data.joined}
                  />
                </div>
              </div>
            )}
            {!personal && !data.joined && !topic && (
              <div className="my-4 flex flex-col items-start gap-3 rounded-xl border border-foreground/15 bg-surface/65 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <h2 className="font-display text-lg font-bold">
                    Member posts
                  </h2>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                    Show posts from participating members. This also lists @
                    {handle} in the member directory. Existing reviews stay
                    private. Choose who sees each new review before saving.
                  </p>
                </div>
                <button
                  className={accent + " shrink-0"}
                  aria-disabled={busy}
                  onClick={() => send({ action: "join" })}
                >
                  Show member posts
                </button>
              </div>
            )}
            {!personal &&
              data.joined &&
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
            {(!personal || selected || draft) && (
              <button
                className="my-4 flex w-full cursor-pointer items-center gap-3 rounded-xl border border-foreground/15 bg-surface px-3 py-3 text-left text-muted-foreground transition-colors hover:border-foreground/40 hover:text-foreground sm:px-4"
                onClick={(event) =>
                  open("New post", undefined, undefined, event.currentTarget)
                }
              >
                <Monogram handle={handle} small />
                <span className="min-w-0 flex-1 line-clamp-2">
                  {draft ||
                    (selected
                      ? "Write about this " +
                        tagKindLabel(selected.attachment.kind) +
                        "…"
                      : "What stayed with you?")}
                </span>
                <PenLine size={17} aria-hidden className="shrink-0" />
              </button>
            )}
            {personal && !data.joined && (
              <p className="py-10 text-muted-foreground">
                You haven’t shared any posts yet.
              </p>
            )}
            {postsVisible && !posts.length && (
              <div className="grid justify-items-center gap-2 py-10 text-center">
                <MessageCircle
                  size={28}
                  className="text-muted-foreground"
                  aria-hidden
                />
                <p className="max-w-sm text-muted-foreground">
                  {query.media
                    ? "No visible posts tagged with " +
                      topics[query.media].name +
                      " yet."
                    : topic
                      ? "No posts here yet. Choose " +
                        topicName(topic) +
                        " as your destination to start the conversation."
                      : query.following
                        ? "No posts from people you follow yet."
                        : query.member === data.me
                          ? "You haven’t shared any posts yet."
                          : query.member
                            ? "No visible posts from this member yet."
                            : "No posts to show here yet."}
                </p>
                {query.media ? (
                  <Link
                    href={
                      personal ? "/profile?view=posts" : filtered(scope, "")
                    }
                    className={quietInk}
                  >
                    Clear media filter
                  </Link>
                ) : query.following ? (
                  <Link href="/catalog?kind=people" className={quietInk}>
                    Find people to follow <ArrowUpRight size={16} aria-hidden />
                  </Link>
                ) : !query.member && !topic && !personal ? (
                  <Link href="/feed/communities" className={quietInk}>
                    Explore communities <ArrowUpRight size={16} aria-hidden />
                  </Link>
                ) : null}
              </div>
            )}
            {postsVisible &&
              posts.map((p) => (
                <article
                  key={p.id}
                  className="min-w-0 border-b border-foreground/15 pt-4 pb-3 sm:pt-5 sm:pb-4"
                >
                  <header className="grid grid-cols-[2rem_minmax(0,1fr)_auto] items-start gap-x-2.5 sm:gap-x-3 xl:grid-cols-[2rem_minmax(0,1fr)_auto_auto]">
                    <Monogram small handle={p.handle} className="mt-1" />
                    <div className="min-w-0">
                      <h2 className="flex flex-wrap items-baseline gap-x-1.5 gap-y-1 font-sans text-sm font-extrabold leading-snug tracking-normal">
                        <Link
                          href={memberProfilePath(p.handle)}
                          title={"@" + p.handle}
                          className="block min-h-6 max-w-full truncate underline-offset-4 hover:underline"
                        >
                          @{p.handle}
                        </Link>
                        <PostCommunity
                          post={p}
                          topic={topic}
                          directory={communityDirectory}
                        />
                      </h2>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-1 text-xs font-medium text-muted-foreground">
                        <time dateTime={p.created}>
                          {formatSocialTime(p.created)}
                        </time>{" "}
                        ·{" "}
                        <span className="inline-flex items-center gap-1 font-semibold">
                          {p.audience === "private" && (
                            <LockKeyhole size={12} aria-hidden />
                          )}
                          {audienceLabels[p.audience]}
                        </span>
                      </p>
                    </div>
                    {!p.review && <Reference post={p} />}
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
                  <div className="mt-2.5 sm:ml-11">
                    {p.review && <Reference post={p} />}
                    <PostBody body={p.body} review={p.review} />
                    <Collapsible.Root defaultOpen={!!replyCursor}>
                      <div className="mt-2 -ml-3 flex flex-wrap items-center gap-1">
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
                            actionStyle +
                            " data-[state=open]:bg-primary/15 data-[state=open]:text-foreground"
                          }
                        >
                          <MessageCircle size={17} />
                          {p.commentCount
                            ? p.commentCount +
                              (p.commentCount === 1 ? " reply" : " replies")
                            : "Reply"}
                        </Collapsible.Trigger>
                      </div>
                      <Collapsible.Content className="mt-4 space-y-3 pb-3 sm:mt-3 sm:space-y-2 sm:pb-2">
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
                                href={memberProfilePath(c.handle)}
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
                    {feedback?.postId === p.id && (
                      <div className={feedback.error ? "pt-2" : "sr-only"}>
                        {status}
                      </div>
                    )}
                  </div>
                </article>
              ))}
            {postsVisible &&
              continuous &&
              last &&
              (pages.more ? (
                <MorePosts
                  key={pages.revision + ":" + nextPage}
                  params={nextPage}
                  viewer={data.me}
                  append={pages.append}
                />
              ) : (
                <p
                  role="status"
                  className="py-6 text-center text-sm font-semibold text-muted-foreground"
                >
                  You’re all caught up.
                </p>
              ))}
            {postsVisible && !continuous && data.more && last && (
              <Link
                className={quiet}
                href={
                  (personal ? "/profile?" : topicPath + "?") +
                  new URLSearchParams({
                    ...(personal
                      ? {
                          view: "posts",
                          ...(query.media ? { media: query.media } : {}),
                        }
                      : topic
                        ? {}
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
          {showRail && (
            <aside className="hidden space-y-3 lg:block">
              <CommunityInfo
                topic={topic}
                record={communityRecord}
                joined={topicJoined}
                participating={data.joined}
              />
              {data.joined && (
                <>
                  <Rule />
                  {privacy}
                </>
              )}
            </aside>
          )}
          {!personal && !topic && !continuous && data.joined && (
            <div className="mt-5 border-t border-foreground/20 pt-3">
              {privacy}
            </div>
          )}
        </div>
      </div>
      {panel && (
        <Sheet
          title={panel.title}
          description={destructiveCopy}
          close={() => {
            if (panel.title === "New post" && !draft.trim() && !selected) {
              setAudience("private");
              setPostDestination(
                topic && joinedCommunities.includes(topic) ? topic : "feed",
              );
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
            {panel.title === "New post" ? (
              <div className="space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center gap-2 font-bold">
                    <Monogram handle={handle} small />@{handle}
                  </div>
                  <PostDestinationPicker
                    value={postDestination}
                    joined={joinedCommunities}
                    communityDirectory={communityDirectory}
                    change={setPostDestination}
                    disabled={busy}
                  />
                  {postDestination !== "feed" && (
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      Post to {topicName(postDestination)}. Choose Members to
                      share with joined members; a media tag is optional.
                    </p>
                  )}
                </div>
                <div className="space-y-1">
                  <textarea
                    form={postForm}
                    readOnly={busy && feedback?.panel === panel}
                    autoFocus
                    required
                    maxLength={1500}
                    rows={5}
                    aria-label="Post text"
                    aria-describedby={postForm + "-count"}
                    placeholder="What stayed with you?"
                    className={paperField}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                  />
                  <p
                    id={postForm + "-count"}
                    className="text-right text-xs tabular-nums text-muted-foreground"
                  >
                    {draft.length} / 1500
                  </p>
                </div>
                <FeedTagPicker
                  initialCommunity={communityRecord?.mediaKind ?? query.media}
                  selected={selected}
                  disabled={busy && feedback?.panel === panel}
                  change={(next) => {
                    setTag(next);
                    if (link) router.replace(topicPath, { scroll: false });
                  }}
                />
                {!data.joined && (
                  <p className="rounded-lg bg-primary/10 p-3 text-sm leading-relaxed">
                    Posting also enables member participation and lists @
                    {handle} in the member directory. Your audience still
                    controls who can read this post. Joining keeps your existing
                    reviews, diary and Taste private.
                  </p>
                )}
                <Rule />
                <form
                  id={postForm}
                  className="flex flex-wrap items-center justify-between gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!postReady || !draft.trim()) return;
                    send({
                      action: "post",
                      body: draft,
                      audience,
                      destination: postDestination,
                      attachment: selected?.attachment,
                    });
                  }}
                >
                  <Audience
                    value={audience}
                    change={setAudience}
                    disabled={busy}
                  />
                  <button
                    className={accent}
                    disabled={!draft.trim() || !postReady || busy}
                    aria-disabled={busy}
                  >
                    Post
                  </button>
                </form>
                {!postReady && (
                  <p
                    role="status"
                    className="text-sm font-semibold text-muted-foreground"
                  >
                    {postDestination !== "feed" &&
                    !joinedCommunities.includes(postDestination)
                      ? "Choose Feed or a community you’ve joined."
                      : "A community post uses the Members audience. Media tags are optional."}
                  </p>
                )}
                <p className="text-sm">
                  {audience === "members"
                    ? postDestination === "feed"
                      ? "Everyone who joined the feed can read this."
                      : "Joined members of " +
                        topicName(postDestination) +
                        " can read this, including in their main Feed."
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
                  {Object.entries(audienceLabels).map(([v, label]) => (
                    <option key={v} value={v}>
                      {label}
                    </option>
                  ))}
                </select>
                <button className={accent} aria-disabled={busy}>
                  Save audience
                </button>
                <p className="text-sm text-muted-foreground">
                  Audience changes apply to the post’s existing destination.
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
