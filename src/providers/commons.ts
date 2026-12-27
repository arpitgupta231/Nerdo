import { z } from "zod";
import { wikidataId } from "@/modules/music-contract";

const licenses = [
  ["CC BY 4.0", "licenses/by/4.0/", "Q20007257"],
  ["CC BY-SA 4.0", "licenses/by-sa/4.0/", "Q18199165"],
  ["CC0", "publicdomain/zero/1.0/", "Q6938433"],
  ["Public domain", "publicdomain/mark/1.0/", null],
] as const;

const info = z.object({
  mime: z.literal("image/jpeg"),
  thumburl: z.string(),
  descriptionurl: z.string(),
  extmetadata: z.record(z.string(), z.object({ value: z.unknown() })),
});
const filePage = z.object({
  pageid: z.number().int().positive(),
  ns: z.literal(6),
  title: z.string(),
  imageinfo: z.tuple([info]),
});
const statement = z.object({
  rank: z.enum(["normal", "preferred"]),
  mainsnak: z.object({
    snaktype: z.literal("value"),
    datavalue: z.object({ value: z.object({ id: wikidataId }) }),
  }),
});

function onlyClaim(value: unknown, expected: string) {
  const entry = z.tuple([statement]).safeParse(value);
  return entry.data?.[0].mainsnak.datavalue.value.id === expected;
}

// P18 is an identifier, never a URL to follow.
function filename(resource: string) {
  const match =
    /^https?:\/\/commons\.wikimedia\.org\/wiki\/Special:FilePath\/([^/?#]+)$/.exec(
      resource,
    );
  if (!match) return;
  try {
    const name = decodeURIComponent(match[1]).replaceAll("_", " ");
    if (/^[^\\/:#?%|<>\p{Cc}]{1,240}\.jpe?g$/iu.test(name)) return name;
  } catch {
    return;
  }
}

const options = {
  credentials: "omit",
  redirect: "error",
  referrerPolicy: "no-referrer",
} as const;
async function api(params: Record<string, string>, signal: AbortSignal) {
  const url = new URL("https://commons.wikimedia.org/w/api.php");
  url.search = new URLSearchParams({
    ...params,
    format: "json",
    formatversion: "2",
    origin: "*",
  }).toString();
  const response = await fetch(url, { ...options, signal });
  if (!response.ok) return null;
  return response.json() as Promise<unknown>;
}

export async function readPortrait(
  resource: string,
  qid: string,
  signal: AbortSignal,
) {
  const name = filename(resource);
  if (!name || !wikidataId.safeParse(qid).success) return null;
  const title = "File:" + name;
  const result = await api(
    {
      action: "query",
      titles: title,
      prop: "imageinfo",
      iiprop: "url|mime|extmetadata",
      iiurlwidth: "320",
      iiextmetadatalanguage: "en",
      iiextmetadatafilter:
        "Artist|Credit|Attribution|LicenseShortName|LicenseUrl|Copyrighted|Restrictions|NonFree|Permission",
    },
    signal,
  );
  const page = z
    .object({ query: z.object({ pages: z.tuple([filePage]) }) })
    .safeParse(result).data?.query.pages[0];
  if (!page || page.title !== title) return null;
  const { thumburl, descriptionurl, extmetadata: meta } = page.imageinfo[0];
  const source = "https://commons.wikimedia.org/wiki/File:";
  const thumb =
    /^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/thumb\/[a-f0-9]\/[a-f0-9]{2}\/([^/?#]+)\/(\d+)px-\1$/.exec(
      thumburl,
    );
  if (!thumb || Number(thumb[2]) > 640 || !descriptionurl.startsWith(source))
    return null;
  const file = "https://commons.wikimedia.org/wiki/Special:FilePath/";
  if (
    filename(file + thumb[1]) !== name ||
    filename(file + descriptionurl.slice(source.length)) !== name
  )
    return null;

  // Commons can supply HTML and custom terms. Only use unambiguous plain credits.
  const creator = z
    .string()
    .trim()
    .min(2)
    .max(120)
    .regex(/^[^<>&\p{Cc}]+$/u)
    .safeParse(meta.Artist?.value).data;
  const credit = meta.Credit?.value;
  if (
    !creator ||
    !/\p{L}/u.test(creator) ||
    /unknown|anonymous|not (?:provided|specified|known)|^n\/a$|^https?:|^own work$/i.test(
      creator,
    ) ||
    (credit !== "Own work" &&
      credit !== '<span class="int-own-work" lang="en">Own work</span>') ||
    meta.Attribution?.value ||
    meta.Permission?.value ||
    meta.Restrictions?.value ||
    (meta.NonFree && meta.NonFree.value !== "False")
  )
    return null;
  const license = licenses.find(
    ([label, path]) =>
      meta.LicenseShortName?.value === label &&
      typeof meta.LicenseUrl?.value === "string" &&
      meta.LicenseUrl.value.replace(/\/?$/, "/") ===
        "https://creativecommons.org/" + path,
  );
  if (!license) return null;
  const [label, path, licenseId] = license;
  const copyrighted = label.startsWith("CC BY");
  if (meta.Copyrighted?.value !== (copyrighted ? "True" : "False")) return null;

  // ImageInfo can be ambiguous on multi-licensed files. Require matching MediaInfo.
  const mid = "M" + page.pageid;
  const data = await api(
    { action: "wbgetentities", ids: mid, props: "claims" },
    signal,
  );
  const entity = z.object({
    id: z.literal(mid),
    type: z.literal("mediainfo"),
    statements: z.record(z.string(), z.unknown()),
  });
  const claims = z
    .object({ entities: z.record(z.string(), entity) })
    .safeParse(data).data?.entities[mid]?.statements;
  if (
    !claims ||
    !onlyClaim(claims.P180, qid) ||
    !onlyClaim(claims.P31, "Q125191") ||
    !onlyClaim(claims.P6216, copyrighted ? "Q50423863" : "Q19652") ||
    (licenseId ? !onlyClaim(claims.P275, licenseId) : claims.P275 !== undefined)
  )
    return null;
  const response = await fetch(thumburl, { ...options, signal });
  if (!response.ok || response.headers.get("content-type") !== "image/jpeg")
    return null;
  const image = await response.blob();
  if (!image.size || image.size > 2_000_000) return null;
  return {
    image,
    creator,
    source: descriptionurl,
    license: label,
    licenseUrl: "https://creativecommons.org/" + path,
  };
}

export type Portrait = NonNullable<Awaited<ReturnType<typeof readPortrait>>>;
