"use client";
import {
  createContext,
  Suspense,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { via } from "@/lib/return-route";
import { usePathname, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Button } from "./ui/button";

type State = "guest" | "member" | "onboarding" | "unknown";
const Session = createContext<State>("unknown");
export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>("unknown");
  const path = usePathname();
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      const result = await fetch("/api/v1/me", {
        cache: "no-store",
        signal: controller.signal,
      });
      const next =
        result.status === 401
          ? "guest"
          : !result.ok
            ? "unknown"
            : (await result.json()).data.profile
              ? "member"
              : "onboarding";
      if (!controller.signal.aborted) setState(next);
    }
    load().catch(() => {
      if (!controller.signal.aborted) setState("unknown");
    });
    return () => controller.abort();
  }, [path]);
  return <Session.Provider value={state}>{children}</Session.Provider>;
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
  const query = useSearchParams().toString();
  return (
    <HeaderLinks
      state={state}
      current={current}
      target={query ? current + "?" + query : current}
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
        aria-current={active ? "page" : undefined}
        href={
          href === "/login" || href === "/onboarding" ? via(href, target) : href
        }
        className={
          "min-h-11 items-center font-bold decoration-primary decoration-4 underline-offset-8 hover:text-foreground hover:underline aria-[current=page]:text-foreground aria-[current=page]:underline " +
          (visibility
            ? visibility + " text-foreground"
            : "inline-flex text-muted-foreground")
        }
      >
        {label}
      </Link>
    );
  }
  function account(visibility: string) {
    if (state === "guest") return link("/login", "Log in", visibility);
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
      {account("inline-flex md:hidden")}
      <nav
        aria-label="Explore"
        className="flex w-full flex-wrap justify-center gap-x-4 gap-y-1 pt-3 sm:gap-x-5 md:w-auto md:pt-0"
      >
        {link("/catalog", "Discover")}
        {link("/feed", "Feed")}
        {link("/library", "Library")}
        {link("/taste", "Taste")}
      </nav>
      {account("hidden md:inline-flex")}
    </>
  );
}
export function HomeActions() {
  const state = useContext(Session);
  if (state === "guest")
    return (
      <>
        <Button variant="outline" asChild>
          <Link href="/signup">Join Nerdo</Link>
        </Button>
        <Button variant="ghost" asChild>
          <Link href="/login">Log in</Link>
        </Button>
      </>
    );
  if (state === "unknown")
    return (
      <Button variant="outline" asChild>
        <Link href="/profile">Account</Link>
      </Button>
    );
  return (
    <Button variant="outline" asChild>
      {state === "member" ? (
        <Link href="/library">My library</Link>
      ) : (
        <Link href="/onboarding">Finish your profile</Link>
      )}
    </Button>
  );
}
