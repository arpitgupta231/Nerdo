"use client";

import { topics } from "./community-topics";
import { FeedSections } from "./feed-sections";
import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { cn } from "@/lib/utils";
import {
  communities,
  genres,
  type Community,
  type Discovery,
  type DiscoveryCommand,
  type Genre,
} from "@/modules/discovery-contract";
import { accent, Monogram, quiet, quietInk } from "./ui/editorial";

function useDiscoveryCommand(afterSave?: () => void) {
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

const descriptions: Record<Community, string> = {
  movie: "Films, directors and reviews.",
  tv: "Series, seasons and memorable episodes.",
  album: "Full-length releases, favourites and new listens.",
  artist: "Musicians, discographies and discoveries.",
};

export function Communities({
  data,
}: {
  data: Pick<Discovery, "participating" | "communities">;
}) {
  const { busy, send, status } = useDiscoveryCommand();
  return (
    <article className="mx-auto -mt-4 mb-auto w-full max-w-5xl wrap-anywhere sm:-mt-6">
      <header className="space-y-3 pb-4 sm:space-y-2 sm:pb-3">
        <p className="text-xs font-bold tracking-[0.14em] text-muted-foreground uppercase">
          Feed / Communities
        </p>
        <h1 className="text-[2rem] sm:text-5xl">
          Communities<span className="text-primary">.</span>
        </h1>
      </header>
      <div className="border-y border-foreground/25">
        <FeedSections active="communities" />
      </div>
      {!data.participating ? (
        <section className="max-w-lg space-y-5 pt-6">
          <h2 className="text-2xl">Start with the member feed</h2>
          <p className="leading-relaxed">
            Joining the feed shares your handle with other members. Then you can
            join topic feeds. Participation is optional.
          </p>
          <Link className={accent} href="/feed">
            Go to the feed
          </Link>
        </section>
      ) : (
        <section className="min-w-0 pt-6 sm:pt-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-3xl">Topic feeds</h2>
            <span className="text-sm font-semibold text-muted-foreground">
              {data.communities.length} joined
            </span>
          </div>
          <p className="mt-3 max-w-prose text-sm leading-relaxed">
            Join to read tagged posts from other participants. New posts you tag
            and share with <strong>Members</strong> appear in that topic too.
          </p>
          <ul className="mt-5 grid gap-4 sm:mt-4 sm:grid-cols-2 sm:gap-3">
            {communities.map((community) => {
              const { name, Icon, tint } = topics[community];
              const joined = data.communities.includes(community);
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
                  className="scroll-mt-6 rounded-xl border border-foreground/20 bg-surface/60 p-4 sm:p-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="flex min-w-0 flex-1 items-center gap-3 font-display text-xl font-bold tracking-tight">
                      {joined ? (
                        <Link
                          className="flex min-h-11 flex-1 items-center gap-3 underline-offset-4 hover:underline"
                          href={"/feed?community=" + community}
                          prefetch={false}
                        >
                          {topicLabel}
                          <ArrowUpRight size={17} aria-hidden />
                        </Link>
                      ) : (
                        topicLabel
                      )}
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
                    {descriptions[community]}
                  </p>
                  {status(community)}
                </li>
              );
            })}
          </ul>
          <p className="mt-5 max-w-prose text-sm leading-relaxed text-muted-foreground">
            Leaving removes your posts from the topic. They stay on your
            profile. If you rejoin, only your new posts appear here.
          </p>
          <p
            id="matches"
            className="mt-4 scroll-mt-6 border-t border-foreground/20 pt-4 text-sm text-muted-foreground"
          >
            Looking for people with similar taste?{" "}
            <Link
              href="/profile?view=matching"
              prefetch={false}
              className="font-bold underline"
            >
              Manage taste matching in your profile.
            </Link>
          </p>
        </section>
      )}
    </article>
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
      <p className="mt-3 text-sm leading-relaxed">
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
                    "inline-flex min-h-11 cursor-pointer items-center rounded-full border border-foreground/40 px-3 text-sm font-bold underline-offset-4 hover:border-foreground aria-pressed:bg-foreground aria-pressed:text-background aria-pressed:underline aria-disabled:cursor-default",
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
            href={"/feed?member=" + id}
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
