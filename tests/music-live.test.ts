import { it, expect } from "vitest";
import { GET } from "@/app/api/v1/music/catalog/route";
let previous = 0;
it.runIf(process.env.MUSICBRAINZ_LIVE === "1").each([
  ["release-group", "OK Computer"],
  ["artist", "Radiohead"],
])(
  "returns live %s search results and matching details",
  async (kind, name) => {
    async function read(
      kind: string,
      query: string,
      attempt = 0,
    ): Promise<{
      items: import("@/modules/music-contract").MusicItem[];
      item: import("@/modules/music-contract").MusicItem;
    }> {
      await new Promise((resolve) =>
        setTimeout(resolve, Math.max(0, previous + 3500 - Date.now())),
      );
      previous = Date.now();
      const response = await GET(
        new Request(
          "http://127.0.0.1/api/v1/music/catalog?kind=" + kind + "&" + query,
        ),
      );
      const body = await response.json();
      console.log(
        kind,
        query,
        response.status,
        Date.now() - previous,
        "ms",
        body.error ?? body.data?.item ?? body.data?.items?.[0],
      );
      if (response.status === 503 && attempt < 2) {
        previous = Date.now() + 5000 * (attempt + 1);
        return read(kind, query, attempt + 1);
      }
      expect(response.status).toBe(200);
      previous = Date.now();
      return body.data;
    }
    const { items } = await read(
      kind,
      "q=" + encodeURIComponent(name) + "&limit=10",
    );
    const match = items.find(
      (x: { name: string; artistCredit: string | null }) =>
        x.name === name &&
        (kind === "artist" || x.artistCredit === "Radiohead"),
    );
    if (!match) throw new Error("Missing search match for " + name);
    const { item } = await read(kind, "id=" + match.id);
    expect(item).toMatchObject({
      provider: "musicbrainz",
      kind,
      id: match.id,
      name,
    });
    if (kind === "release-group") expect(item.artistCredit).toBe("Radiohead");
  },
  240000,
);
