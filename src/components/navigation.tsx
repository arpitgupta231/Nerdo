"use client";
import {
  createContext,
  Suspense,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { ThemeMenu } from "./theme-menu";
import { NotificationBell } from "./notification-bell";
import { Monogram } from "./ui/editorial";
import { via } from "@/lib/return-route";
import { usePathname, useSearchParams } from "next/navigation";
import Link from "next/link";
import Image from "next/image";

type State = "guest" | "member" | "onboarding" | "unknown" | "unavailable";
const Session = createContext<State>("unknown");
const Viewer = createContext<string | null>(null);
type AvatarIdentity = { owner: string; handle: string };
const ProfileAvatar = createContext<AvatarIdentity | null>(null);
export function useViewerScope() {
  return useContext(Viewer);
}
export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>("unknown");
  const [avatar, setAvatar] = useState<AvatarIdentity | null>(null);
  const path = usePathname();
  const [scope, setScope] = useState<{ path: string; owner: string } | null>(
    null,
  );
  useEffect(() => {
    let active: AbortController | undefined;
    async function load(controller: AbortController) {
      const result = await fetch("/api/v1/me", {
        cache: "no-store",
        signal: controller.signal,
      });
      const viewer = result.ok ? (await result.json()).data : null;
      if (controller.signal.aborted) return;
      const guest = result.status === 401;
      setState(
        guest
          ? "guest"
          : !viewer
            ? "unavailable"
            : viewer.profile
              ? "member"
              : "onboarding",
      );
      setAvatar(
        viewer?.id && viewer.profile
          ? { owner: viewer.id, handle: viewer.profile.username }
          : null,
      );
      setScope(
        guest
          ? { path, owner: "guest" }
          : viewer?.id
            ? { path, owner: "user:" + viewer.id }
            : null,
      );
    }
    function refresh(event?: Event) {
      active?.abort();
      if (event) {
        setScope(null);
        if (document.hidden) return;
      }
      active = new AbortController();
      const controller = active;
      load(controller).catch(() => {
        if (!controller.signal.aborted) {
          setState("unavailable");
          setAvatar(null);
        }
      });
    }
    refresh();
    if (path === "/catalog")
      document.addEventListener("visibilitychange", refresh);
    return () => {
      active?.abort();
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [path]);
  return (
    <Session.Provider value={state}>
      <Viewer.Provider value={scope?.path === path ? scope.owner : null}>
        <ProfileAvatar.Provider value={avatar}>
          {children}
        </ProfileAvatar.Provider>
      </Viewer.Provider>
    </Session.Provider>
  );
}
export function Navigation() {
  return (
    <Suspense fallback={<HeaderLinks />}>
      <Links />
    </Suspense>
  );
}
function Links() {
  const state = useContext(Session);
  const avatar = useContext(ProfileAvatar);
  const current = usePathname();
  const params = useSearchParams();
  const query = params.toString();
  return (
    <HeaderLinks
      state={state}
      avatar={avatar}
      current={current}
      target={
        current === "/signup" || current === "/login"
          ? (params.get("returnTo") ?? undefined)
          : query
            ? current + "?" + query
            : current
      }
    />
  );
}

function ProfilePhoto({ avatar }: { avatar: AvatarIdentity | null }) {
  const [loaded, setLoaded] = useState(false);
  return (
    <span
      aria-hidden
      className="relative inline-grid size-9 place-items-center overflow-hidden rounded-full"
    >
      <Monogram handle={avatar?.handle ?? "?"} className="size-9 text-lg" />
      {avatar && (
        <Image
          src="/api/v1/me/avatar"
          alt=""
          unoptimized
          loading="eager"
          width={36}
          height={36}
          onLoad={() => setLoaded(true)}
          onError={() => setLoaded(false)}
          className={
            "absolute inset-0 size-full rounded-full object-cover " +
            (loaded ? "opacity-100" : "opacity-0")
          }
        />
      )}
    </span>
  );
}

export function HeaderLinks({
  state = "unknown",
  avatar = null,
  current = "",
  target,
}: {
  state?: State;
  avatar?: AvatarIdentity | null;
  current?: string;
  target?: string;
}) {
  function link(href: string, label: string, visibility?: string) {
    const active =
      current === href ||
      current.startsWith(href + "/") ||
      (href === "/feed" &&
        (current === "/communities" || current.startsWith("/communities/")));
    return (
      <Link
        prefetch={href === "/login" || href === "/onboarding" ? false : null}
        aria-current={active ? "page" : undefined}
        href={
          href === "/login" || href === "/onboarding" ? via(href, target) : href
        }
        className={
          visibility
            ? visibility +
              " min-h-11 items-center rounded-full bg-foreground px-3 text-xs font-extrabold text-background hover:underline underline-offset-4 min-[375px]:px-4 min-[375px]:text-sm"
            : "inline-flex min-h-12 min-w-0 items-center justify-center border-b-[3px] border-transparent pt-[3px] font-bold text-muted-foreground hover:border-foreground/30 hover:text-foreground aria-[current=page]:border-primary aria-[current=page]:text-foreground @min-[40rem]/masthead:min-w-11"
        }
      >
        {label}
      </Link>
    );
  }
  function account(visibility: string) {
    if (state === "guest" || state === "unavailable")
      return link("/login", "Log in", visibility);
    if (state === "onboarding")
      return link("/onboarding", "Set up profile", visibility);
    if (state === "member") {
      const active = current === "/profile" || current.startsWith("/profile/");
      return (
        <Link
          href="/profile"
          aria-label="My profile"
          title="My profile"
          aria-current={active ? "page" : undefined}
          className="inline-grid size-11 shrink-0 place-items-center rounded-full border-2 border-transparent hover:border-foreground/40 aria-[current=page]:border-primary"
        >
          <ProfilePhoto key={avatar?.owner} avatar={avatar} />
        </Link>
      );
    }
    return link("/profile", "Account", visibility);
  }
  return (
    <>
      <div className="flex items-center gap-1 @min-[21rem]/masthead:gap-3 @min-[40rem]/masthead:order-last @min-[40rem]/masthead:gap-2 @min-[55rem]/masthead:gap-4">
        <ThemeMenu />
        {state === "member" && avatar && (
          <NotificationBell key={avatar.owner} />
        )}
        {account("inline-flex")}
      </div>
      <nav
        aria-label="Explore"
        className="mt-2 grid w-full grid-cols-4 text-[.8125rem] @min-[21rem]/masthead:text-sm sm:text-base @min-[40rem]/masthead:mt-0 @min-[40rem]/masthead:flex @min-[40rem]/masthead:w-auto @min-[40rem]/masthead:gap-5 @min-[40rem]/masthead:text-sm @min-[55rem]/masthead:gap-8 @min-[55rem]/masthead:text-base"
      >
        {link("/catalog", "Discover")}
        {link("/feed", "Feed")}
        {link("/library", "Library")}
        {link("/taste", "Taste")}
      </nav>
    </>
  );
}

export function HomeActions({ closing = false }: { closing?: boolean }) {
  const state = useContext(Session);
  const [href, label] = {
    guest: ["/signup", "Join Nerdo"],
    member: ["/library", "My library"],
    onboarding: ["/onboarding", "Finish your profile"],
    unknown: ["/profile", "Account"],
    unavailable: ["/signup", "Join Nerdo"],
  }[state];
  return (
    <>
      <Link
        href={href}
        className={
          "inline-flex min-h-12 items-center justify-center rounded-full px-5 font-extrabold " +
          (closing
            ? "bg-ink text-paper hover:underline"
            : "border-2 max-[375px]:px-3 hover:bg-foreground hover:text-background")
        }
      >
        {label}
      </Link>
      {closing && (state === "guest" || state === "unavailable") && (
        <Link
          href="/login"
          className="inline-flex min-h-11 items-center font-bold underline underline-offset-4 hover:decoration-2"
        >
          Log in
        </Link>
      )}
    </>
  );
}
