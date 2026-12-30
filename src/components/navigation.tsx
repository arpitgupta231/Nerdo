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
import { via } from "@/lib/return-route";
import { usePathname, useSearchParams } from "next/navigation";
import Link from "next/link";

type State = "guest" | "member" | "onboarding" | "unknown" | "unavailable";
const Session = createContext<State>("unknown");
const Viewer = createContext<string | null>(null);
export function useViewerScope() {
  return useContext(Viewer);
}
export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>("unknown");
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
        if (!controller.signal.aborted) setState("unavailable");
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
        {children}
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
  const current = usePathname();
  const params = useSearchParams();
  const query = params.toString();
  return (
    <HeaderLinks
      state={state}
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

function HeaderLinks({
  state = "unknown",
  current = "",
  target,
}: {
  state?: State;
  current?: string;
  target?: string;
}) {
  function link(href: string, label: string, visibility?: string) {
    const active = current === href || current.startsWith(href + "/");
    return (
      <Link
        prefetch={href === "/login" || href === "/onboarding" ? false : null}
        aria-current={active ? "page" : undefined}
        href={
          href === "/login" || href === "/onboarding" ? via(href, target) : href
        }
        className={
          "min-h-11 items-center justify-center font-bold decoration-primary decoration-4 underline-offset-8 hover:text-foreground hover:underline aria-[current=page]:text-foreground aria-[current=page]:underline " +
          (visibility
            ? visibility + " text-xs min-[375px]:text-sm text-foreground"
            : "inline-flex min-w-11 shrink-0 text-muted-foreground")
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
    return link(
      "/profile",
      state === "member" ? "My profile" : "Account",
      visibility,
    );
  }
  return (
    <>
      <div className="flex items-center gap-1 min-[375px]:gap-3 md:hidden">
        <ThemeMenu />
        {account("inline-flex")}
      </div>
      <nav
        aria-label="Explore"
        className="mt-3 flex w-full flex-wrap justify-between border-y border-foreground/25 text-xs min-[375px]:text-sm sm:justify-center sm:gap-x-4 sm:text-base md:mt-0 md:w-auto md:border-0 md:text-sm lg:gap-x-8 lg:text-base"
      >
        {link("/catalog", "Discover")}
        {link("/feed", "Feed")}
        {(state === "member" || current === "/communities") &&
          link("/communities", "Communities")}
        {link("/library", "Library")}
        {link("/taste", "Taste")}
      </nav>
      <div className="hidden items-center gap-2 md:flex lg:gap-4">
        <ThemeMenu />
        {account("inline-flex")}
      </div>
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
