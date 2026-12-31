import { beforeEach, afterEach, expect, it, vi } from "vitest";
import { createGenius, geniusToken } from "@/providers/genius";
import { resolveGeniusArtist } from "@/providers/genius-identity";
import { geniusArtistLink, geniusEnrichment } from "@/modules/genius-contract";
import { GET } from "@/app/api/v1/music/genius-artist/route";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { GeniusLink } from "@/components/culture/genius-link";

const settings = {
  NERDO_ENABLE_GENIUS_LINKS: "true",
  NERDO_GENIUS_TERMS_REVIEWED: "true",
  GENIUS_ACCESS_TOKEN: "synthetic-provider-fixture-token",
};
const id = "123",
  slug = "Example-artist",
  url = "https://genius.com/artists/" + slug;
const entity = { type: "uri", value: "https://www.wikidata.org/entity/Q123" };
const literal = (value: string) => ({ type: "literal", value });
const mapping = {
  item: entity,
  appleId: literal("42"),
  geniusId: literal(id),
  slug: literal(slug),
  geniusOwner: entity,
  slugOwner: entity,
};
const result = (...bindings: unknown[]) =>
  Response.json({ results: { bindings } });
const genius = (value: object = {}) =>
  Response.json({
    meta: { status: 200 },
    response: {
      artist: {
        id: 123,
        url,
        description: { plain: "Not licensed to copy" },
        image_url: "https://example.invalid/art",
        ...value,
      },
    },
  });
beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it("requires reviewed settings and a valid server-only token before any enrichment", async () => {
  for (const env of [
    {},
    { ...settings, NERDO_ENABLE_GENIUS_LINKS: "false" },
    { ...settings, NERDO_GENIUS_TERMS_REVIEWED: "false" },
    { ...settings, GENIUS_ACCESS_TOKEN: "bad\nheader" },
  ]) {
    const f = vi.fn(),
      resolve = vi.fn(),
      gate = vi.fn();
    expect(await createGenius(() => env, f, resolve, gate)("42")).toEqual({
      status: "disabled",
    });
    expect(f).not.toHaveBeenCalled();
    expect(resolve).not.toHaveBeenCalled();
    expect(gate).not.toHaveBeenCalled();
    expect(geniusToken(env)).toBeUndefined();
  }
  vi.stubEnv("NERDO_ENABLE_GENIUS_LINKS", "false");
  const f = vi.fn();
  vi.stubGlobal("fetch", f);
  const disabled = await GET(
    new Request("http://localhost/api/v1/music/genius-artist?id=42"),
  );
  expect(await disabled.json()).toEqual({ data: { status: "disabled" } });
  expect(disabled.headers.get("cache-control")).toBe("private, no-store");
  for (const q of [
    "id=01",
    "id=1&id=2",
    "id=42&genius=123",
    "id=9007199254740992",
    "q=guess",
  ]) {
    expect(
      (
        await GET(
          new Request("http://localhost/api/v1/music/genius-artist?" + q),
        )
      ).status,
    ).toBe(400);
  }
  expect(f).not.toHaveBeenCalled();
});
it("requires exact reciprocal unique Wikidata identifiers, never names", async () => {
  const f = vi.fn<typeof fetch>().mockResolvedValue(result(mapping));
  expect(await resolveGeniusArtist("42", f)).toEqual({ id, slug });
  const request = new URL(String(f.mock.calls[0][0]));
  const query = request.searchParams.get("query");
  expect(query).toContain('wdt:P2850 "42"');
  expect(query).toContain("?geniusOwner wdt:P6351 ?geniusId");
  expect(query).toContain("?slugOwner wdt:P2373 ?slug");
  expect(query).toContain("LIMIT 2");
  expect(query).not.toMatch(/label|name/i);
  for (const bindings of [
    [],
    [mapping, mapping],
    [{ ...mapping, appleId: literal("43") }],
    [
      {
        ...mapping,
        geniusOwner: {
          ...entity,
          value: "https://www.wikidata.org/entity/Q999",
        },
      },
    ],
    [
      {
        ...mapping,
        slugOwner: { ...entity, value: "https://www.wikidata.org/entity/Q999" },
      },
    ],
    [{ ...mapping, geniusId: literal("01") }],
    [{ ...mapping, disambiguation: literal("true") }],
    [{ ...mapping, slug: literal("../unknown") }],
  ]) {
    expect(
      await resolveGeniusArtist("42", async () => result(...bindings)),
    ).toBeNull();
  }
});
it("uses only the official artist detail endpoint and returns a same-identity canonical link", async () => {
  const f = vi.fn<typeof fetch>().mockResolvedValue(genius());
  const release = vi.fn(async () => {});
  const gate = {
    music: vi.fn(async () => ({ release })),
    tmdb: vi.fn(),
    pauseTmdb: vi.fn(),
  };
  const service = createGenius(
    () => ({ ...settings, VERCEL_ENV: "production" }),
    f,
    async () => ({ id, slug }),
    () => gate,
  );
  const value = await service("42");
  expect(value).toEqual({ status: "ready", link: url });
  expect(geniusEnrichment.safeParse(value).success).toBe(true);
  expect(JSON.stringify(value)).not.toMatch(/description|image_url|token/);
  expect(String(f.mock.calls[0][0])).toBe("https://api.genius.com/artists/123");
  expect(f.mock.calls[0][1]).toMatchObject({
    headers: {
      Authorization: "Bearer " + settings.GENIUS_ACCESS_TOKEN,
      Accept: "application/json",
    },
    redirect: "error",
    cache: "no-store",
  });
  expect(gate.music).toHaveBeenCalledWith("genius");
  expect(release).toHaveBeenCalledWith(60000);
  expect(await service("43")).toEqual({ status: "unavailable" });
  expect(f).toHaveBeenCalledTimes(1);
});
it("fails closed on missing production Redis, ambiguous ids and malicious provider links", async () => {
  const f = vi.fn();
  const resolve = vi.fn(async () => ({ id, slug }));
  const noGate = createGenius(
    () => ({ ...settings, VERCEL_ENV: "production" }),
    f,
    resolve,
    () => undefined,
  );
  expect(await noGate("42")).toEqual({ status: "unavailable" });
  expect(f).not.toHaveBeenCalled();
  expect(resolve).not.toHaveBeenCalled();
  const missing = createGenius(
    () => settings,
    f,
    async () => null,
    () => undefined,
  );
  expect(await missing("42")).toEqual({ status: "unlinked" });
  expect(f).not.toHaveBeenCalled();
  for (const value of [
    { id: 124 },
    { url: "https://evil.invalid/artists/" + slug },
    { url: "https://genius.com/artists/Someone-else" },
    { url: url + "?redirect=other" },
  ]) {
    const service = createGenius(
      () => settings,
      async () => genius(value),
      async () => ({ id, slug }),
      () => undefined,
    );
    expect(await service("42")).toEqual({ status: "unlinked" });
  }
});
it("coalesces only identical active requests and honours provider Retry-After", async () => {
  let send!: (value: Response) => void;
  const fetcher = vi.fn<typeof fetch>(
    () =>
      new Promise((resolve) => {
        send = resolve;
      }),
  );
  const service = createGenius(
    () => settings,
    fetcher,
    async () => ({ id, slug }),
    () => undefined,
  );
  const first = service("42"),
    second = service("42");
  expect(first).toBe(second);
  expect(await service("43")).toEqual({ status: "unavailable" });
  await vi.advanceTimersByTimeAsync(0);
  send(new Response(null, { status: 429, headers: { "Retry-After": "120" } }));
  expect(await first).toEqual({ status: "unavailable" });
  await vi.advanceTimersByTimeAsync(119999);
  expect(await service("42")).toEqual({ status: "unavailable" });
  expect(fetcher).toHaveBeenCalledTimes(1);
});
it("renders a validated Wikidata-only link without claiming Genius API access", () => {
  expect(
    renderToStaticMarkup(
      createElement(GeniusLink, { id: "42", enabled: false, fallback: url }),
    ),
  ).toContain("via Wikidata");
  expect(
    renderToStaticMarkup(
      createElement(GeniusLink, { id: "42", enabled: false, fallback: url }),
    ),
  ).toContain('href="' + url + '"');
  expect(
    renderToStaticMarkup(
      createElement(GeniusLink, {
        id: "42",
        enabled: false,
        fallback: "https://evil.invalid",
      }),
    ),
  ).toBe("");
  expect(geniusArtistLink("https://genius.com/artists/" + slug + "/")).toBe(
    url,
  );
});
