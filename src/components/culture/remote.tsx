"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { via } from "@/lib/return-route";
import Link from "next/link";
import { ChevronDown, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

class RequestError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

async function request<T>(path: string, options: RequestInit): Promise<T> {
  const response = await fetch("/api/v1/" + path, {
    cache: "no-store",
    ...options,
  });
  const result = await response.json();
  if (!response.ok)
    throw new RequestError(
      response.status,
      result.error?.code,
      result.error?.message ?? "Something went wrong.",
    );
  return result.data;
}
const message = (error: unknown) =>
  error instanceof RequestError
    ? error.message
    : "Couldn’t reach Nerdo. Try again.";

export function Remote<T>({
  path,
  refreshOnReview,
  missing,
  loading,
  guestMessage,
  failureDisclosure,
  children,
}: {
  path: string;
  refreshOnReview?: boolean;
  guestMessage?: string;
  failureDisclosure?: string;
  missing?: ReactNode;
  loading?: ReactNode;
  children: (value: T, refresh: () => void) => ReactNode;
}) {
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!refreshOnReview) return;
    const reload = () => setRetry((n) => n + 1);
    window.addEventListener("nerdo:review-change", reload);
    return () => window.removeEventListener("nerdo:review-change", reload);
  }, [refreshOnReview]);
  return (
    <Load
      key={path + ":" + retry}
      retried={retry > 0}
      path={path}
      guestMessage={guestMessage}
      failureDisclosure={failureDisclosure}
      missing={missing}
      loading={loading}
      refresh={() => setRetry((n) => n + 1)}
    >
      {children}
    </Load>
  );
}

function Load<T>({
  retried,
  guestMessage,
  failureDisclosure,
  path,
  missing,
  loading,
  refresh,
  children,
}: {
  retried: boolean;
  guestMessage?: string;
  failureDisclosure?: string;
  path: string;
  missing?: ReactNode;
  loading?: ReactNode;
  refresh: () => void;
  children: (value: T, refresh: () => void) => ReactNode;
}) {
  const [result, setResult] = useState<{ data: T } | { error: unknown }>();
  useEffect(() => {
    const controller = new AbortController();
    request<T>(path, { signal: controller.signal })
      .then((data) => setResult({ data }))
      .catch((error) => {
        if (!controller.signal.aborted) setResult({ error });
      });
    return () => controller.abort();
  }, [path]);
  if (!result)
    return (
      loading ?? (
        <p
          role="status"
          className="flex items-center gap-2 py-6 text-sm font-semibold text-muted-foreground"
        >
          <RefreshCw
            aria-hidden
            size={16}
            className="motion-safe:animate-spin"
          />
          Loading…
        </p>
      )
    );
  if ("data" in result) return children(result.data, refresh);
  const error = result.error;
  if (missing && error instanceof RequestError && error.status === 404)
    return missing;
  if (
    error instanceof RequestError &&
    (error.status === 401 ||
      (error.status === 403 && error.code === "onboarding_required"))
  ) {
    return (
      <div className="space-y-4 py-4 text-sm leading-relaxed text-muted-foreground">
        <p>
          {guestMessage ??
            "Keep a private diary, rate titles and build collections."}
        </p>
        <Button asChild>
          <Link
            href={via(
              error.status === 401 ? "/login" : "/onboarding",
              window.location.pathname + window.location.search,
            )}
          >
            {error.status === 401 ? "Log in" : "Finish your profile"}
          </Link>
        </Button>
      </div>
    );
  }
  const retryButton = (
    <Button
      variant="outline"
      size="sm"
      onClick={refresh}
      ref={(button) => {
        if (button && retried && document.activeElement === document.body)
          button.focus();
      }}
    >
      <RefreshCw aria-hidden />
      Try again
    </Button>
  );
  if (failureDisclosure)
    return (
      <details className="group" open={retried}>
        <summary className="flex min-h-11 w-full cursor-pointer list-none items-center justify-between gap-2 py-2 font-bold [&::-webkit-details-marker]:hidden">
          <span>{failureDisclosure}</span>
          <ChevronDown
            size={16}
            aria-hidden
            className="shrink-0 transition-transform group-open:rotate-180"
          />
        </summary>
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
          <p role="status">{message(error)}</p>
          {retryButton}
        </div>
      </details>
    );
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/25 bg-destructive/5 p-4">
      <p
        role="alert"
        className="max-w-prose text-sm leading-relaxed font-semibold wrap-anywhere"
      >
        {message(error)}
      </p>
      {retryButton}
    </div>
  );
}

export function useLibraryAction({ customSuccessFocus = false } = {}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const trigger = useRef<HTMLElement | null>(null);
  const messageRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (pending || !trigger.current) return;
    const control = trigger.current;
    trigger.current = null;
    if (document.activeElement !== document.body) return;
    (control.isConnected ? control : messageRef.current)?.focus();
  }, [pending]);
  const [failure, setFailure] = useState(false);
  const [notice, setNotice] = useState("");
  async function send<T>(
    resource: string,
    method: string,
    payload: object,
    done: (data: T) => void,
    success = "Saved",
  ) {
    if (pending) return;
    const active = document.activeElement;
    trigger.current =
      active instanceof HTMLElement && active !== document.body ? active : null;
    setFailure(false);
    setPending(true);
    setNotice("");
    try {
      const data = await request<T>("library" + resource, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (customSuccessFocus) trigger.current = null;
      done(data);
      if ("review" in payload || "rating" in payload)
        window.dispatchEvent(new Event("nerdo:review-change"));
      if ("reviewAudience" in payload && data && typeof data === "object")
        setNotice(
          "reviewAudience" in data &&
            (data.reviewAudience === "members" ||
              data.reviewAudience === "mutuals")
            ? "Posted to Feed"
            : "Saved privately",
        );
      else setNotice(success);
      router.refresh();
    } catch (error) {
      setFailure(true);
      setNotice(message(error));
    } finally {
      setPending(false);
    }
  }
  return {
    pending,
    send,
    status: (
      <p
        ref={messageRef}
        tabIndex={-1}
        role={failure ? "alert" : "status"}
        className={
          "text-sm font-semibold not-empty:mb-3 " +
          (failure ? "text-destructive" : "")
        }
      >
        {pending ? "Saving…" : notice}
      </p>
    ),
  };
}
