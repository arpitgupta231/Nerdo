"use client";
import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
export default function Recent({ until }: { until: number }) {
  const [tracks, setTracks] = useState<
    { name: string; artist: string; id: string }[]
  >([]);
  const [status, setStatus] = useState("");
  const pending = useRef<AbortController | null>(null);
  function clear() {
    pending.current?.abort();
    setTracks([]);
    setStatus("");
  }
  useEffect(() => {
    const channel = new BroadcastChannel("nerdo-spotify");
    function refresh() {
      clear();
      window.location.replace("/spotify");
    }
    channel.onmessage = () => {
      clear();
      setStatus("Access ended. Reload to reconnect.");
    };
    const timer = setTimeout(refresh, Math.max(0, until - Date.now()));
    window.addEventListener("pagehide", clear);
    return () => {
      pending.current?.abort();
      channel.close();
      clearTimeout(timer);
      window.removeEventListener("pagehide", clear);
    };
  }, [until]);
  async function load() {
    const request = new AbortController();
    pending.current = request;
    setStatus("Loading…");
    setTracks([]);
    try {
      const r = await fetch("/spotify/local?action=recent", {
        method: "POST",
        signal: request.signal,
        cache: "no-store",
      });
      if (r.status === 401) {
        setStatus("Access ended. Reload to reconnect.");
        return;
      }
      if (!r.ok) throw new Error();
      const items = await r.json();
      if (request.signal.aborted) return;
      setTracks(items);
      setStatus(items.length ? "" : "No recent plays found.");
    } catch {
      if (request.signal.aborted) return;
      setStatus("Couldn’t load plays. Try again or disconnect and reconnect.");
    }
  }
  return (
    <section className="space-y-6 sm:space-y-4">
      <Button onClick={load} disabled={status === "Loading…"}>
        Load recent plays
      </Button>
      <p role="status">
        {status}{" "}
        {status.startsWith("Access ended") && (
          <a href="/spotify" className="underline">
            Reload
          </a>
        )}
      </p>
      <ol className="divide-y">
        {tracks.map((t, i) => (
          <li key={i} className="py-4 sm:py-3 [overflow-wrap:anywhere]">
            <a
              className="font-bold underline"
              href={"https://open.spotify.com/track/" + t.id}
              rel="noreferrer"
            >
              {t.name}
            </a>
            <p>{t.artist}</p>
          </li>
        ))}
      </ol>
      <form
        action="/spotify/local?action=disconnect"
        method="post"
        onSubmit={() => {
          clear();
          const channel = new BroadcastChannel("nerdo-spotify");
          channel.postMessage("clear");
          channel.close();
        }}
      >
        <Button variant="outline">Disconnect Spotify</Button>
      </form>
    </section>
  );
}
