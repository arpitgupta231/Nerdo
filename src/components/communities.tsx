"use client";

import { communityPresentation } from "./community-topics";
import {
  communityHref,
  type CommunityDirectory,
  type CommunityRecord,
} from "@/modules/community-contract";
import { FeedSections } from "./feed-sections";
import { ArrowUpRight, Check, ChevronDown, Search } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { cn } from "@/lib/utils";
import { enableFeedParticipation } from "@/lib/feed-participation";
import {
  genres,
  type Community,
  type Discovery,
  type DiscoveryCommand,
  type Genre,
} from "@/modules/discovery-contract";
import { memberProfilePath } from "@/modules/people-contract";
import { accent, Monogram, quiet, quietInk, paperField } from "./ui/editorial";

function useDiscoveryCommand(afterSave?: () => void, participating = true) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [notice, setNotice] = useState<{
    target: Community | "match";
    message: string;
    error?: boolean;
  } | null>(null);

  function send(command: DiscoveryCommand, message: string) {
    if (busy) return;
    const target = command.action === "match" ? "match" : command.community;
    setNotice({ target, message: "Saving…" });
    start(async () => {
      try {
        if (command.action === "join" && !participating) {
          // The explicit Join community action is also consent to list the
          // viewer's handle. Visiting the directory or a topic never joins.
          if (!(await enableFeedParticipation())) {
            setNotice({
              target,
              message: "Couldn’t join the feed. Refresh before trying again.",
              error: true,
            });
            return;
          }
          // Reflect successful enrollment even if the topic write fails.
          router.refresh();
        }
        const response = await fetch("/api/v1/discovery", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(command),
        });
        const result = await response.json();
        if (!response.ok || result.data?.ok !== true) {
          setNotice({
            target,
            message: result.error?.message ?? "Couldn’t save. Try again.",
            error: true,
          });
          return;
        }
        afterSave?.();
        setNotice({ target, message });
        router.refresh();
      } catch {
        setNotice({
          target,
          message: "Couldn’t confirm the change. Refresh before trying again.",
          error: true,
        });
      }
    });
  }

  function status(target: Community | "match") {
    if (notice?.target !== target) return null;
    return (
      <p
        role={notice.error ? "alert" : "status"}
        className={
          "py-1 text-sm font-semibold " +
          (notice.error ? "text-destructive" : "text-muted-foreground")
        }
      >
        {notice.message}
      </p>
    );
  }

  return { busy, send, status, setNotice };
}

export function Communities({ data }: { data: CommunityDirectory }) {
  const [filter, setFilter] = useState("");
  const query = filter.trim().toLowerCase();
  const results = data.items.filter(({ title, slug, description }) =>
    [title, slug, description].some((value) =>
      value.toLowerCase().includes(query),
    ),
  );
  const { busy, send, status } = useDiscoveryCommand(
    undefined,
    data.participating,
  );
  return (
    <article className="mx-auto -mt-4 mb-auto w-full max-w-5xl wrap-anywhere sm:-mt-6">
      <header className="space-y-3 pb-4 sm:space-y-2 sm:pb-3">
        <h1 className="text-[2rem] sm:text-5xl">
          Communities<span className="text-primary">.</span>
        </h1>
      </header>
      <div className="border-y border-foreground/25">
        <FeedSections
          active="communities"
          joinedCommunities={data.joined}
          communityDirectory={data.items}
        />
      </div>
      <section className="min-w-0 pt-6 sm:pt-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-3xl">Topic feeds</h2>
          <span className="text-sm font-semibold text-muted-foreground">
            {data.joined.length} joined
          </span>
        </div>
        <p className="mt-3 max-w-prose text-sm leading-relaxed">
          Join to read posts shared with the topic. Choose a community as your
          post destination and <strong>Members</strong> as its audience. Media
          tags are optional.
        </p>
        {!data.participating && (
          <p className="mt-3 rounded-lg bg-primary/10 p-3 text-sm leading-relaxed">
            Joining a topic also enables member participation and shares your
            handle with other members. Your library, existing reviews, diary and
            Taste stay private.
          </p>
        )}
        {data.items.length > 0 && (
          <div className="relative mt-5">
            <Search
              size={18}
              aria-hidden
              className="absolute top-3.5 left-3 text-muted-foreground"
            />
            <input
              type="search"
              aria-label="Filter communities"
              placeholder="Filter communities by name or topic"
              className={cn(paperField, "pl-10")}
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
            />
          </div>
        )}
        <p
          role="status"
          className={results.length ? "sr-only" : "py-4 text-muted-foreground"}
        >
          {results.length
            ? results.length + " communities"
            : query
              ? "No matching communities. Try a different word."
              : "No communities available yet."}
        </p>
        <ul className="mt-5 grid gap-4 sm:mt-4 sm:grid-cols-2">
          {results.map((record) => {
            const community = record.slug;
            const { name, Icon, tint } = communityPresentation(
              community,
              data.items,
            );
            const joined = data.joined.includes(community);
            const action = joined ? "Leave" : "Join";
            const topicLabel = (
              <>
                <span
                  className={cn(
                    "grid size-11 shrink-0 place-items-center rounded-full",
                    tint,
                  )}
                >
                  <Icon size={21} aria-hidden />
                </span>
                <span>{name}</span>
              </>
            );
            return (
              <li
                id={`community-${community}`}
                key={community}
                className="min-w-0 scroll-mt-6 rounded-xl border border-foreground/15 bg-surface p-4 transition-colors focus-within:border-foreground/40 hover:border-foreground/35 sm:p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h3 className="flex min-w-0 flex-1 items-center gap-3 font-display text-xl font-bold tracking-tight">
                    <Link
                      className="flex min-h-11 min-w-0 flex-1 items-center gap-2 underline-offset-4 hover:underline sm:gap-3"
                      href={communityHref(community)}
                      prefetch={false}
                    >
                      {topicLabel}
                      <ArrowUpRight
                        size={17}
                        aria-hidden
                        className="shrink-0"
                      />
                    </Link>
                  </h3>
                  <button
                    disabled={busy}
                    aria-label={action + " " + name}
                    className={
                      joined
                        ? cn(
                            quiet,
                            "min-w-20 rounded-full border border-foreground/25 px-4",
                          )
                        : cn(accent, "min-w-20 px-4")
                    }
                    onClick={() =>
                      send(
                        { action: joined ? "leave" : "join", community },
                        joined
                          ? "You left " + name + "."
                          : "Joined. Open " + name + " to see posts.",
                      )
                    }
                  >
                    {action}
                  </button>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                  {record.description}
                </p>
                {status(community)}
              </li>
            );
          })}
        </ul>
        <p className="mt-5 max-w-prose text-sm leading-relaxed text-muted-foreground">
          Leaving removes your posts from the topic. They stay on your profile.
          If you rejoin, only your new posts appear here.
        </p>
        <p
          id="matches"
          className="mt-4 scroll-mt-6 border-t border-foreground/20 pt-4 text-sm text-muted-foreground"
        >
          Looking for people with similar taste?{" "}
          <Link
            href="/taste?view=matching"
            prefetch={false}
            className="font-bold underline underline-offset-4 max-sm:flex max-sm:min-h-11 max-sm:w-fit max-sm:items-center"
          >
            Manage taste matching in Taste.
          </Link>
        </p>
      </section>
    </article>
  );
}

export function CommunityInfo({
  topic,
  joined,
  participating,
  record,
  compact = false,
}: {
  topic: Community;
  joined: boolean;
  participating: boolean;
  record?: CommunityRecord;
  compact?: boolean;
}) {
  const { name, Icon, tint } = communityPresentation(
    topic,
    record ? [record] : [],
  );
  const { busy, send, status } = useDiscoveryCommand(undefined, participating);
  const membershipAction = (
    <button
      className={cn(
        joined ? quiet : accent,
        joined && "border border-foreground/30",
        compact ? "shrink-0 rounded-full px-4" : "w-full justify-center",
        joined && !compact && "rounded-lg",
      )}
      disabled={busy}
      aria-label={(joined ? "Leave " : "Join ") + name}
      onClick={() =>
        send(
          { action: joined ? "leave" : "join", community: topic },
          joined ? "You left " + name + "." : "Joined " + name + ".",
        )
      }
    >
      {compact
        ? joined
          ? "Leave"
          : "Join"
        : joined
          ? "Leave community"
          : "Join community"}
    </button>
  );
  const details = (
    <>
      <div className="space-y-2 border-t border-foreground/20 pt-4 text-sm leading-relaxed">
        <h3 className="font-display text-base font-bold">Community activity</h3>
        <p>
          Joined members can read posts addressed to {name} and shared with
          Members.
        </p>
        <p className="text-muted-foreground">
          Leaving removes your posts from this topic, but they stay on your
          profile. Rejoining does not restore old posts.
        </p>
      </div>
      <div className="space-y-2 border-t border-foreground/20 pt-4">
        <h3 className="font-display text-base font-bold">
          Community guidelines
        </h3>
        <p className="text-sm leading-relaxed text-muted-foreground">
          {record
            ? "Keep discussions on topic and follow these community rules."
            : "Keep discussions on topic and respect other members."}
        </p>
        {record && (
          <ol className="list-decimal space-y-2 pl-5 text-sm">
            {record.rules.map((rule, index) => (
              <li key={index}>{rule}</li>
            ))}
          </ol>
        )}
        <Link
          href="/terms"
          className="inline-flex min-h-11 items-center text-sm font-bold underline underline-offset-4"
        >
          Read the community guidelines
        </Link>
      </div>
    </>
  );
  return (
    <section
      aria-label={"About " + name}
      className={cn(
        "rounded-xl border border-foreground/20 bg-surface/65",
        compact ? "space-y-3 p-3" : "space-y-4 p-4",
      )}
    >
      <div className={cn("flex items-center", compact ? "gap-2" : "gap-3")}>
        <span
          className={cn(
            "grid shrink-0 place-items-center rounded-full",
            compact ? "size-9" : "size-11",
            tint,
          )}
        >
          <Icon size={compact ? 19 : 22} aria-hidden />
        </span>
        <div className={cn("min-w-0", compact && "flex-1")}>
          <h2 className={compact ? "text-lg leading-tight" : "text-xl"}>
            About {name}
          </h2>
          <p className="text-xs font-bold text-muted-foreground">
            {joined ? "Joined" : "Not joined"}
          </p>
        </div>
        {compact && membershipAction}
      </div>
      <p className="text-sm leading-relaxed">
        {record?.description ?? "Discuss the community topic."}
      </p>
      {!participating && (
        <p className="text-xs leading-relaxed text-muted-foreground">
          Joining also lists your handle in the member directory. Your library,
          existing reviews, diary and Taste stay private.
        </p>
      )}
      {!compact && membershipAction}
      {status(topic)}
      {compact ? (
        <details className="group">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 border-t border-foreground/20 text-sm font-bold text-muted-foreground hover:text-foreground [&::-webkit-details-marker]:hidden">
            <span className="group-open:hidden">Read more</span>
            <span className="hidden group-open:inline">Read less</span>
            <ChevronDown
              aria-hidden
              size={18}
              className="shrink-0 transition-transform group-open:rotate-180"
            />
          </summary>
          <div className="space-y-4">{details}</div>
        </details>
      ) : (
        details
      )}
    </section>
  );
}

export function TasteMatching({
  data,
  suggestions,
}: {
  data: Pick<Discovery, "participating" | "genres" | "matches">;
  suggestions: Genre[];
}) {
  const [draft, setDraft] = useState<Genre[] | null>(null);
  const matchingTitle = useRef<HTMLHeadingElement>(null);
  const matching = data.genres.length > 0;
  const editing = !matching || draft !== null;
  const picked = draft ?? data.genres;
  const turningOff = matching && !picked.length;
  const { busy, send, status, setNotice } = useDiscoveryCommand(() => {
    setDraft(null);
    matchingTitle.current?.focus();
  });

  function turnOff() {
    send(
      { action: "match", genres: [] },
      "Matching is off. Your picks were removed.",
    );
  }

  if (!data.participating)
    return (
      <section className="max-w-lg space-y-5 pt-6">
        <h2 className="text-2xl">Taste matching</h2>
        <p className="leading-relaxed">
          Join the member feed to opt in to taste matching. Joining shares your
          handle with other members; your library and ratings stay private.
        </p>
        <Link className={accent} href="/feed">
          Go to the feed
        </Link>
      </section>
    );
  return (
    <section className="min-w-0 space-y-2 pt-6 sm:pt-5">
      <h2
        className="scroll-mt-6 text-3xl"
        id="matches"
        ref={matchingTitle}
        tabIndex={-1}
      >
        Taste matching
      </h2>
      <p className="mt-3 max-w-prose text-sm leading-relaxed text-muted-foreground">
        People who turn on matching can see your handle and only the genres you
        both pick. They could learn more of your picks by changing theirs. Your
        library and ratings stay private.
      </p>
      {editing ? (
        <fieldset className="mt-6 min-w-0 sm:mt-5">
          <legend className="font-bold">Choose up to five genres</legend>
          {suggestions.length > 0 && (
            <p className="mt-1 text-sm text-muted-foreground">
              From your private Taste · {suggestions.join(", ")}
            </p>
          )}
          <div className="mt-4 flex flex-wrap gap-3 sm:gap-2">
            {genres.map((genre) => {
              const selected = picked.includes(genre);
              const limit = !selected && picked.length >= 5;
              return (
                <button
                  key={genre}
                  aria-pressed={selected}
                  aria-disabled={busy || limit}
                  className={cn(
                    "inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full border border-foreground/25 px-3 text-sm font-bold transition-colors hover:border-foreground aria-pressed:bg-foreground aria-pressed:text-background aria-disabled:cursor-default",
                    limit && "text-muted-foreground",
                  )}
                  onClick={() => {
                    if (busy || limit) return;
                    setNotice(null);
                    setDraft(
                      selected
                        ? picked.filter((g) => g !== genre)
                        : [...picked, genre],
                    );
                  }}
                >
                  <Check
                    aria-hidden
                    size={15}
                    className={selected ? "" : "invisible"}
                  />
                  {genre}
                </button>
              );
            })}
          </div>
          <p role="status" className="mt-3 text-sm text-muted-foreground">
            {picked.length} of 5 selected
            {picked.length === 5 && ". Remove one to pick another."}
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
            <button
              className={accent}
              disabled={!matching && !picked.length}
              aria-disabled={busy || (!matching && !picked.length)}
              onClick={() =>
                turningOff
                  ? turnOff()
                  : send(
                      { action: "match", genres: picked },
                      "Matching preferences saved.",
                    )
              }
            >
              {turningOff
                ? "Turn off matching"
                : matching
                  ? "Save genres"
                  : "Turn on matching"}
            </button>
            {matching && (
              <button
                className={quietInk}
                aria-disabled={busy}
                onClick={() => {
                  if (busy) return;
                  setNotice(null);
                  setDraft(null);
                  matchingTitle.current?.focus();
                }}
              >
                Cancel
              </button>
            )}
          </div>
        </fieldset>
      ) : (
        <>
          <p className="mt-4 font-bold">{data.genres.join(" · ")}</p>
          <div className="flex flex-wrap gap-x-5">
            <button
              className={quietInk}
              aria-disabled={busy}
              onClick={() => {
                if (busy) return;
                setNotice(null);
                setDraft(data.genres);
                matchingTitle.current?.focus();
              }}
            >
              Edit genres
            </button>
            <button className={quiet} aria-disabled={busy} onClick={turnOff}>
              Turn off matching
            </button>
          </div>
        </>
      )}
      {status("match")}
      {matching && !editing && <Matches matches={data.matches} />}
    </section>
  );
}

function Matches({ matches }: Pick<Discovery, "matches">) {
  return matches.length ? (
    <ul className="mt-4 divide-y divide-foreground/20 border-t border-foreground/20">
      {matches.map(({ id, handle, shared }) => (
        <li key={id}>
          <Link
            prefetch={false}
            href={memberProfilePath(handle)}
            className="group flex items-center gap-3 py-4"
          >
            <Monogram handle={handle} />
            <span className="min-w-0 grow">
              <span className="block font-bold group-hover:underline">
                @{handle}
              </span>
              <span className="text-sm text-muted-foreground">
                You both picked {shared.join(", ")}
              </span>
            </span>
            <ArrowUpRight size={19} aria-hidden className="shrink-0" />
          </Link>
        </li>
      ))}
    </ul>
  ) : (
    <p className="mt-4 border-t border-foreground/20 pt-4 text-muted-foreground">
      No matches yet. Check back when more members have picked a genre you
      share.
    </p>
  );
}
