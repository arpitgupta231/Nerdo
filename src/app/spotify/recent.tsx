"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
export default function Recent() {
  const [tracks, setTracks] = useState<
    { name: string; artist: string; id: string }[]
  >([]);
  const [status, setStatus] = useState("");
  async function load() {
    setStatus("Loading…");
    setTracks([]);
    try {
      const r = await fetch("/spotify/local?action=recent", {
        method: "POST",
        cache: "no-store",
      });
      if (!r.ok) throw new Error();
      const items = await r.json();
      setTracks(items);
      setStatus(items.length ? "" : "No recent plays found.");
    } catch {
      setStatus("Couldn’t load plays. Try again or disconnect and reconnect.");
    }
  }
  return (
    <section className="space-y-4">
      <Button onClick={load} disabled={status === "Loading…"}>
        Load recent plays
      </Button>
      <p role="status">{status}</p>
      <ol className="divide-y">
        {tracks.map((t, i) => (
          <li key={i} className="py-3 [overflow-wrap:anywhere]">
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
    </section>
  );
}
