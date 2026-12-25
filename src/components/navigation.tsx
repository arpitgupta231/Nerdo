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
    <Suspense
      fallback={
        <>
          <nav
            aria-label="Explore"
            className="order-last flex w-full flex-wrap justify-center gap-x-4 gap-y-1 pt-3 sm:gap-x-5 md:order-none md:w-auto md:pt-0"
          >
            <Link
              href="/catalog"
              className="inline-flex min-h-11 items-center font-bold text-muted-foreground hover:text-foreground"
            >
              Discover
            </Link>
            <Link
              href="/feed"
              className="inline-flex min-h-11 items-center font-bold text-muted-foreground hover:text-foreground"
            >
              Feed
            </Link>
            <Link
              href="/library"
              className="inline-flex min-h-11 items-center font-bold text-muted-foreground hover:text-foreground"
            >
              Library
            </Link>
            <Link
              href="/taste"
              className="inline-flex min-h-11 items-center font-bold text-muted-foreground hover:text-foreground"
            >
              Taste
            </Link>
          </nav>
          <Link
            href="/profile"
            className="inline-flex min-h-11 items-center font-bold text-muted-foreground hover:text-foreground"
          >
            Account
          </Link>
        </>
      }
    >
      <Links />
    </Suspense>
  );
}
function Links() {
  const state = useContext(Session);
  const current = usePathname();
  const query = useSearchParams();
  const qs = query.toString();
  const target = qs ? current + "?" + qs : current;
  function link(href: string, label: string, primary = true) {
    const active = current === href || current.startsWith(href + "/");
    return (
      <Link
        aria-current={active ? "page" : undefined}
        href={
          href === "/login" || href === "/onboarding" ? via(href, target) : href
        }
        className={
          "inline-flex min-h-11 items-center font-bold decoration-primary decoration-4 underline-offset-8 hover:text-foreground hover:underline aria-[current=page]:text-foreground aria-[current=page]:underline " +
          (primary ? "text-muted-foreground" : "text-foreground")
        }
      >
        {label}
      </Link>
    );
  }
  return (
    <>
      <nav
        aria-label="Explore"
        className="order-last flex w-full flex-wrap justify-center gap-x-4 gap-y-1 pt-3 sm:gap-x-5 md:order-none md:w-auto md:pt-0"
      >
        {link("/catalog", "Discover")}
        {link("/feed", "Feed")}
        {link("/library", "Library")}
        {link("/taste", "Taste")}
      </nav>
      {state === "guest"
        ? link("/login", "Log in", false)
        : state === "onboarding"
          ? link("/onboarding", "Set up profile", false)
          : link(
              "/profile",
              state === "member" ? "My profile" : "Account",
              false,
            )}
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
