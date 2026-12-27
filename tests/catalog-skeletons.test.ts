import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { TitleDetails } from "@/components/culture/details";
import { MusicDetailPage } from "@/components/culture/music-details";
import { ITunesDetailPage } from "@/components/culture/itunes-details";
import { MusicResults } from "@/components/culture/music-results";

const id = "10000000-0000-4000-8000-000000000008";

it.each([
  ["title details", createElement(TitleDetails, { id, back: "/catalog" })],
  [
    "artist details and discography",
    createElement(MusicDetailPage, { id, kind: "artist" }),
  ],
  [
    "album details",
    createElement(MusicDetailPage, { id, kind: "release-group" }),
  ],
  ["artists", createElement(MusicResults, { kind: "artist", q: "Coast" })],
  ["albums", createElement(MusicResults, { kind: "release-group", q: "Tide" })],
  [
    "artist details and discography",
    createElement(ITunesDetailPage, { id: "42", kind: "artist" }),
  ],
  [
    "album details",
    createElement(ITunesDetailPage, { id: "53", kind: "album" }),
  ],
] as const)(
  "announces loading %s once without interactive placeholders",
  (label, view) => {
    const html = renderToStaticMarkup(view);
    expect(html.match(/role="status"/g)).toHaveLength(1);
    expect(html).toContain("Loading " + label + "…");
    const status = html.slice(html.indexOf('role="status"'));
    expect(status).toContain('aria-hidden="true"');
    expect(status).toContain("motion-safe:animate-pulse");
    expect(status).not.toMatch(/<(?:a|button|input)\b|tabindex=/i);
  },
);
