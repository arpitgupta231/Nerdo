import { afterEach, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MusicDetails } from "@/components/culture/music-details";
import { createMusicBrainz } from "@/providers/musicbrainz";
import { readLinkedMetadata } from "@/providers/wikidata";

const id = "10000000-0000-4000-8000-000000000008";
const artist = "689870a4-a1e4-4912-b17f-7b2664215698";
const album = "b988d08c-5d86-4a57-9557-c83b399e3580";
const relation = (type: string, qid = "Q123") => ({
  "type-id": type,
  "target-type": "url",
  direction: "forward",
  ended: false,
  url: { resource: "https://www.wikidata.org/wiki/" + qid },
});
const entity = { id, name: "Northern Lights", title: "Northern Lights" };
const description = (value: string, lang = "en") => ({
  description: { value, type: "literal", "xml:lang": lang },
});
afterEach(() => {
  vi.unstubAllGlobals();
});

it.each([
  ["artist", artist, "P434"],
  ["release-group", album, "P436"],
] as const)(
  "matches the %s relationship and canonical MBID before displaying a description",
  async (kind, type, property) => {
    const mb = vi.fn<typeof fetch>().mockResolvedValue(
      Response.json({
        ...entity,
        relations: [relation(type), relation(type)],
      }),
    );
    const item = await createMusicBrainz(mb).lookup(
      kind,
      id.replace(/8$/, "9"),
    );
    expect(mb).toHaveBeenCalledOnce();
    expect(item.wikidataId).toBe("Q123");
    const html = renderToStaticMarkup(
      createElement(MusicDetails, { item, retry: vi.fn() }),
    );
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain(entity.name);
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      Response.json({
        results: { bindings: [description("Example description")] },
      }),
    );
    vi.stubGlobal("fetch", fetcher);
    const signal = new AbortController().signal;
    expect(
      await readLinkedMetadata(kind, item.id, "Q123", signal),
    ).toMatchObject({ description: "Example description" });
    const [url, options] = fetcher.mock.calls[0];
    const endpoint = new URL(String(url));
    expect(endpoint.searchParams.get("query")?.includes("wdt:P18")).toBe(
      kind === "artist",
    );
    expect(endpoint.origin).toBe("https://query.wikidata.org");
    expect(endpoint.searchParams.get("query")).toContain(
      "wd:Q123 wdt:" + property + ' "' + id + '"',
    );
    expect(endpoint.searchParams.get("query")).toContain(
      "FILTER NOT EXISTS { wd:Q123 wdt:P31 wd:Q4167410 }",
    );
    expect(options).toMatchObject({
      signal,
      credentials: "omit",
      referrerPolicy: "no-referrer",
    });
  },
);

it("omits absent, ambiguous, wrong-kind, ended and noncanonical links", async () => {
  for (const relations of [
    [],
    [relation(album)],
    [relation(artist), relation(artist, "Q456")],
    [{ ...relation(artist), ended: true }],
    [relation(artist, "Q123?foo")],
    [
      {
        ...relation(artist),
        url: { resource: "https://example.invalid/wiki/Q123" },
      },
    ],
  ]) {
    const item = await createMusicBrainz(async () =>
      Response.json({ ...entity, relations }),
    ).lookup("artist", id);
    expect(item.wikidataId).toBeUndefined();
    expect(
      renderToStaticMarkup(
        createElement(MusicDetails, { item, retry: vi.fn() }),
      ),
    ).not.toContain("aria-live");
  }
});

it("omits ambiguous portraits and preserves descriptions, including on albums", async () => {
  const image = {
    type: "uri",
    value: "http://commons.wikimedia.org/wiki/Special:FilePath/Test.jpg",
  };
  for (const kind of ["artist", "release-group"] as const) {
    const row = { ...description("Example"), image };
    const bindings =
      kind === "artist"
        ? [
            row,
            {
              ...row,
              image: { ...image, value: image.value.replace("Test", "Other") },
            },
          ]
        : [row];
    vi.stubGlobal("fetch", async () =>
      Response.json({ results: { bindings } }),
    );
    const result = await readLinkedMetadata(
      kind,
      id,
      "Q123",
      new AbortController().signal,
    );
    expect(result?.description).toBe("Example");
    expect(result?.image).toBeUndefined();
  }
});

it("never enriches search rows", async () => {
  const api = createMusicBrainz(async () =>
    Response.json({ artists: [{ ...entity, relations: [relation(artist)] }] }),
  );
  expect(
    (await api.search("artist", entity.name, 1))[0].wikidataId,
  ).toBeUndefined();
});

it("ignores empty, disambiguation, unexpected and unavailable metadata", async () => {
  for (const bindings of [
    [],
    [description("Wikimedia disambiguation page")],
    [description("   ")],
    [description("essai", "fr")],
    [description("a"), description("b")],
    [{}],
    null,
  ]) {
    vi.stubGlobal("fetch", async () =>
      bindings
        ? Response.json({ results: { bindings } })
        : new Response(null, { status: 503 }),
    );
    expect(
      await readLinkedMetadata(
        "artist",
        id,
        "Q123",
        new AbortController().signal,
      ),
    ).toBeNull();
  }
});
