import { afterEach, expect, it, vi } from "vitest";
import { lookupWikidata, albumEvidence } from "@/providers/catalog-wikidata";

const row = {
  item: { type: "uri", value: "http://www.wikidata.org/entity/Q123" },
  externalId: { type: "literal", value: "456" },
  description: { type: "literal", "xml:lang": "en", value: "  Example work  " },
};
const result = (...bindings: unknown[]) =>
  Response.json({ results: { bindings } });

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it.each([
  ["artist", "P2850"],
  ["album", "P2281"],
  ["movie", "P4947"],
  ["tv", "P4983"],
] as const)("queries only the direct %s identifier", async (kind, property) => {
  const fetcher = vi.fn<typeof fetch>().mockResolvedValue(result(row));
  vi.stubGlobal("fetch", fetcher);
  expect(await lookupWikidata(kind, "456")).toEqual({
    itemId: "Q123",
    description: "Example work",
  });
  expect(fetcher).toHaveBeenCalledOnce();
  const [input, options] = fetcher.mock.calls[0];
  const url = new URL(String(input));
  expect(url.origin + url.pathname).toBe("https://query.wikidata.org/sparql");
  const query = url.searchParams.get("query");
  expect(query).toContain(
    "wdt:" + property + ' "456" ; wdt:' + property + " ?externalId",
  );
  expect(query).toMatch(/OPTIONAL\s*\{\s*\?item schema:description/);
  expect(query).toContain('LANG(?description) = "en"');
  expect(query).toContain("FILTER NOT EXISTS { ?item wdt:P31 wd:Q4167410 }");
  expect(query).toContain("LIMIT 2");
  expect(query).not.toMatch(/P18\b|label/i);
  expect(query).toContain(
    "?wikipedia schema:about ?item ; schema:isPartOf <https://en.wikipedia.org/>",
  );
  if (kind === "album") {
    expect(query).toContain("?item wdt:P5813 ?release");
    expect(query).toContain("?item wdt:P436 ?group");
    expect(query).toContain("GROUP BY ?item ?externalId ?description");
  } else {
    expect(query).not.toMatch(/P5813|P436|GROUP_CONCAT/);
  }
  expect(options).toMatchObject({
    credentials: "omit",
    referrerPolicy: "no-referrer",
    redirect: "error",
    signal: expect.any(AbortSignal),
  });
});

const release = "00000000-0000-4000-8000-000000000011";
const group = "00000000-0000-4000-8000-000000000012";
const literal = (value: string) => ({ type: "literal", value });
const linked = { ...row, releases: literal(release), groups: literal(group) };

it.each([
  [release, group, "release", release],
  [release, "", "release", release],
  ["", group, "release-group", group],
] as const)(
  "resolves a single %s / %s link without requiring a description",
  async (r, g, kind, mbid) => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      result({
        ...row,
        description: undefined,
        releases: literal(r),
        groups: literal(g),
      }),
    );
    vi.stubGlobal("fetch", fetcher);
    expect(await lookupWikidata("album", "456")).toEqual({
      itemId: "Q123",
      cover: { itemId: "Q123", collectionId: "456", kind, mbid },
    });
    expect(fetcher).toHaveBeenCalledOnce();
  },
);

it("rejects conflicting Apple identities even when only one has release evidence", async () => {
  for (const other of [
    {
      ...row,
      item: { ...row.item, value: "http://www.wikidata.org/entity/Q999" },
    },
    { ...linked, externalId: literal("457") },
  ]) {
    vi.stubGlobal("fetch", async () => result(linked, other));
    expect(await lookupWikidata("album", "456")).toBeNull();
  }
});

it("keeps verified text but rejects malformed, missing or ambiguous cover IDs", async () => {
  for (const bad of [
    { releases: literal(""), groups: literal("") },
    { releases: literal(release + "|" + group) },
    { groups: literal(group + "|" + release) },
    { releases: literal(group) },
    { releases: literal("00000000-0000-0000-0000-000000000000") },
    { releases: literal("ffffffff-ffff-ffff-ffff-ffffffffffff") },
    { releases: literal("not-a-release") },
    { groups: literal(group + "/front") },
    { groups: undefined },
    { releases: { type: "uri", value: release } },
  ]) {
    vi.stubGlobal("fetch", async () => result({ ...linked, ...bad }));
    expect(await lookupWikidata("album", "456")).toEqual({
      itemId: "Q123",
      description: "Example work",
    });
  }
});

it("never treats artist or screen evidence as album art", async () => {
  vi.stubGlobal("fetch", async () => result(linked));
  for (const kind of ["artist", "movie", "tv"] as const)
    expect(await lookupWikidata(kind, "456")).not.toHaveProperty("cover");
});

it("does not query malformed IDs, unknown kinds or cancelled navigations", async () => {
  const fetcher = vi.fn<typeof fetch>();
  vi.stubGlobal("fetch", fetcher);
  for (const id of [
    "",
    "0",
    "0456",
    "456 ",
    "1.5",
    "9007199254740992",
    '1" . ?x',
  ]) {
    expect(await lookupWikidata("movie", id)).toBeNull();
  }
  // @ts-expect-error Runtime input cannot select a property via the prototype.
  expect(await lookupWikidata("constructor", "456")).toBeNull();
  expect(await lookupWikidata("movie", "456", AbortSignal.abort())).toBeNull();
  expect(fetcher).not.toHaveBeenCalled();
});

it("declines ambiguous items and editions, even when one lacks English text", async () => {
  const other = { ...row.item, value: "http://www.wikidata.org/entity/Q124" };
  const otherId = { ...row.externalId, value: "457" };
  for (const bindings of [
    [],
    [row, { ...row, item: other }],
    [row, { item: other, externalId: row.externalId }],
    [row, { ...row, externalId: otherId }],
    [{ ...row, externalId: otherId }],
    [
      {
        ...row,
        item: { ...row.item, value: "https://example.org/entity/Q123" },
      },
    ],
    [{ ...row, item: { ...row.item, value: row.item.value + "/other" } }],
  ]) {
    vi.stubGlobal("fetch", async () => result(...bindings));
    expect(await lookupWikidata("album", "456")).toBeNull();
  }
});

it("ignores missing, malformed and non-English descriptions", async () => {
  for (const description of [
    undefined,
    { ...row.description, "xml:lang": "fr" },
    { ...row.description, type: "uri" },
    ...[
      " ",
      "a".repeat(251),
      "Wikimedia disambiguation page",
      "a\nb",
      "<b>text</b>",
    ].map((value) => ({ ...row.description, value })),
  ]) {
    vi.stubGlobal("fetch", async () => result({ ...row, description }));
    expect(await lookupWikidata("tv", "456")).toBeNull();
  }
});

it.each([
  ["offline", () => Promise.reject(new TypeError("offline"))],
  ["rate limit", async () => new Response(null, { status: 429 })],
  ["invalid JSON", async () => new Response("invalid JSON")],
  [
    "partial result",
    async () => new Response(result(row).body, { status: 206 }),
  ],
  [
    "retry-after",
    async () =>
      new Response(result(row).body, { headers: { "Retry-After": "60" } }),
  ],
] as const)("skips enrichment on %s without retrying", async (_, read) => {
  const fetcher = vi.fn<typeof fetch>(read);
  vi.stubGlobal("fetch", fetcher);
  expect(await lookupWikidata("artist", "456")).toBeNull();
  expect(fetcher).toHaveBeenCalledOnce();
});

it("drops a late result after timeout or navigation", async () => {
  const timeout = new AbortController();
  const navigation = new AbortController();
  const deadline = vi
    .spyOn(AbortSignal, "timeout")
    .mockReturnValue(timeout.signal);
  const fetcher = vi
    .fn<typeof fetch>()
    .mockImplementation(async () => result(row));
  vi.stubGlobal("fetch", fetcher);
  const first = lookupWikidata("tv", "456", navigation.signal);
  navigation.abort();
  expect(await first).toBeNull();
  expect(fetcher.mock.calls[0][1]?.signal?.aborted).toBe(true);
  const second = lookupWikidata("tv", "456");
  expect(deadline).toHaveBeenCalledWith(5000);
  timeout.abort();
  expect(await second).toBeNull();
  expect(fetcher.mock.calls[1][1]?.signal?.aborted).toBe(true);
});

it("links an artist by unique P434 and an album by P436 even with a different edition MBID", async () => {
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(
      result({ ...row, owner: row.item, artist: literal(release) }),
    )
    .mockResolvedValueOnce(result({ ...linked, owner: row.item }));
  vi.stubGlobal("fetch", fetcher);
  expect((await lookupWikidata("artist", "456"))?.music).toEqual({
    kind: "artist",
    mbid: release,
  });
  expect(
    new URL(String(fetcher.mock.calls[0][0])).searchParams.get("query"),
  ).toContain("?owner wdt:P434 ?artist");
  expect((await lookupWikidata("album", "456"))?.music).toEqual({
    kind: "album",
    mbid: group,
  });
});
it("never substitutes an edition, ambiguous artist or unrelated owner for a catalogue link", async () => {
  const a = { ...row, owner: row.item, artist: literal(group) };
  for (const rows of [
    [a, { ...a, artist: literal(release) }],
    [
      {
        ...a,
        owner: { ...row.item, value: "http://www.wikidata.org/entity/Q999" },
      },
    ],
    [{ ...a, artist: literal("invalid") }],
  ]) {
    vi.stubGlobal("fetch", async () => result(...rows));
    expect((await lookupWikidata("artist", "456"))?.music).toBeUndefined();
  }
  vi.stubGlobal("fetch", async () =>
    result({ ...linked, owner: row.item, groups: literal("") }),
  );
  expect((await lookupWikidata("album", "456"))?.music).toBeUndefined();
});

it("distinguishes a confirmed lack of links from unavailable or ambiguous album evidence", async () => {
  const empty = { ...row, releases: literal(""), groups: literal("") };
  for (const bindings of [[], [empty]]) {
    vi.stubGlobal("fetch", async () => result(...bindings));
    expect(await albumEvidence("456")).toEqual({ scope: "edition" });
  }
  for (const bindings of [
    [row],
    [empty, empty],
    [{ ...empty, disambiguation: literal("true") }],
    [{ ...empty, releases: literal(release) }],
    [linked],
  ]) {
    vi.stubGlobal("fetch", async () => result(...bindings));
    expect(await albumEvidence("456")).toBeNull();
  }
  vi.stubGlobal("fetch", async () => new Response(null, { status: 503 }));
  expect(await albumEvidence("456")).toBeNull();
  vi.stubGlobal("fetch", async () => result({ ...linked, owner: row.item }));
  expect(await albumEvidence("456")).toEqual({
    scope: "group",
    releaseId: release,
    id: group,
    itemId: "Q123",
  });
});

it("keeps Apple editions distinct when the only shared evidence is a group", async () => {
  for (const id of ["1802175271", "1804427542"]) {
    vi.stubGlobal("fetch", async () =>
      result({
        ...linked,
        externalId: literal(id),
        owner: row.item,
        releases: literal(""),
      }),
    );
    expect(await albumEvidence(id)).toEqual({ scope: "edition" });
  }
});

it("uses only an exact linked Wikipedia URL when no description is present", async () => {
  const wiki = {
    ...row,
    description: undefined,
    wikipedia: { type: "uri", value: "https://en.wikipedia.org/wiki/Example" },
  };
  vi.stubGlobal("fetch", async () => result(wiki));
  expect(await lookupWikidata("artist", "456")).toEqual({
    itemId: "Q123",
    wikipedia: wiki.wikipedia.value,
  });
  for (const url of [
    "https://evil.invalid/wiki/Example",
    "https://en.wikipedia.org.evil.invalid/wiki/Example",
    "https://en.wikipedia.org/wiki/Example?redirect=no",
    "https://en.wikipedia.org/w/index.php",
  ]) {
    vi.stubGlobal("fetch", async () =>
      result({ ...wiki, wikipedia: { type: "uri", value: url } }),
    );
    expect(await lookupWikidata("artist", "456")).toBeNull();
  }
});

it("returns only a unique direct Genius artist slug linked by Wikidata", async () => {
  const artist = {
    ...row,
    geniusSlug: { type: "literal", value: "Example-artist" },
  };
  const fetcher = vi.fn<typeof fetch>().mockResolvedValue(result(artist));
  vi.stubGlobal("fetch", fetcher);
  expect(await lookupWikidata("artist", "456")).toEqual({
    itemId: "Q123",
    description: "Example work",
    geniusLink: "https://genius.com/artists/Example-artist",
  });
  const query = new URL(String(fetcher.mock.calls[0][0])).searchParams.get(
    "query",
  );
  expect(query).toContain("?item wdt:P2373 ?geniusSlug");
  expect(query).toContain("FILTER(?alternateGenius != ?geniusSlug)");
  expect(query).toContain("FILTER(?otherGeniusOwner != ?item)");
  expect(fetcher).toHaveBeenCalledOnce();
  vi.stubGlobal("fetch", async () =>
    result({ ...artist, geniusSlug: { type: "literal", value: "../invalid" } }),
  );
  expect(await lookupWikidata("artist", "456")).not.toHaveProperty(
    "geniusLink",
  );
  vi.stubGlobal("fetch", async () =>
    result(artist, {
      ...artist,
      item: { ...row.item, value: "http://www.wikidata.org/entity/Q999" },
    }),
  );
  expect(await lookupWikidata("artist", "456")).toBeNull();
});
