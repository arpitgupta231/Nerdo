"use client";
import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

class RequestError extends Error {
  constructor(
    readonly status: number,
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
  children,
}: {
  path: string;
  children: (value: T, refresh: () => void) => ReactNode;
}) {
  const [retry, setRetry] = useState(0);
  return (
    <Load
      key={path + ":" + retry}
      path={path}
      refresh={() => setRetry((n) => n + 1)}
    >
      {children}
    </Load>
  );
}

function Load<T>({
  path,
  refresh,
  children,
}: {
  path: string;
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
      <p role="status" className="py-10 text-center font-bold">
        Loading…
      </p>
    );
  if ("data" in result) return children(result.data, refresh);
  const error = result.error;
  if (
    error instanceof RequestError &&
    (error.status === 401 || error.status === 403)
  ) {
    return (
      <div className="space-y-4 py-6">
        <p>Keep a private diary, rate titles and build collections.</p>
        <Button asChild>
          <Link href={error.status === 401 ? "/login" : "/onboarding"}>
            {error.status === 401 ? "Log in" : "Finish your profile"}
          </Link>
        </Button>
      </div>
    );
  }
  return (
    <div className="space-y-4 py-8">
      <p role="alert">{message(error)}</p>
      <Button onClick={refresh}>Try again</Button>
    </div>
  );
}

export function useLibraryAction() {
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState("");
  async function send<T>(
    resource: string,
    method: string,
    payload: object,
    done: (data: T) => void,
    success = "Saved",
  ) {
    if (pending) return;
    setPending(true);
    setNotice("");
    try {
      const data = await request<T>("library" + resource, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      done(data);
      setNotice(success);
    } catch (error) {
      setNotice(message(error));
    } finally {
      setPending(false);
    }
  }
  return {
    pending,
    send,
    status: (
      <p role="status" className="text-sm font-semibold">
        {pending ? "Saving…" : notice}
      </p>
    ),
  };
}
