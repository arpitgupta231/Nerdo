import { afterEach, expect, it, vi } from "vitest";
import { readPortrait } from "@/providers/commons";

const resource =
  "http://commons.wikimedia.org/wiki/Special:FilePath/Test%20Image.jpg";
const thumburl =
  "https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Test_Image.jpg/330px-Test_Image.jpg";
const descriptionurl = "https://commons.wikimedia.org/wiki/File:Test_Image.jpg";
const claim = (id: string) => [
  {
    rank: "normal",
    mainsnak: { snaktype: "value", datavalue: { value: { id } } },
  },
];
const signal = new AbortController().signal;
function fixture(
  fields: Record<string, unknown> = {},
  statements: Record<string, unknown> = {},
  urls: Record<string, unknown> = {},
) {
  const meta = {
    Artist: "Sample Creator",
    Credit: "Own work",
    LicenseShortName: "CC BY 4.0",
    LicenseUrl: "https://creativecommons.org/licenses/by/4.0/",
    Copyrighted: "True",
    ...fields,
  };
  const extmetadata = Object.fromEntries(
    Object.entries(meta).map(([key, value]) => [key, { value }]),
  );
  const page = {
    pageid: 42,
    ns: 6,
    title: "File:Test Image.jpg",
    imageinfo: [
      { mime: "image/jpeg", thumburl, descriptionurl, ...urls, extmetadata },
    ],
  };
  const entity = {
    id: "M42",
    type: "mediainfo",
    statements: {
      P180: claim("Q123"),
      P31: claim("Q125191"),
      P6216: claim("Q50423863"),
      P275: claim("Q20007257"),
      ...statements,
    },
  };
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(Response.json({ query: { pages: [page] } }))
    .mockResolvedValueOnce(Response.json({ entities: { M42: entity } }))
    .mockResolvedValueOnce(
      new Response("dummy", { headers: { "Content-Type": "image/jpeg" } }),
    );
  vi.stubGlobal("fetch", fetcher);
  return fetcher;
}
afterEach(() => {
  vi.unstubAllGlobals();
});

it.each([
  ["CC BY 4.0", "licenses/by/4.0/", "Q20007257"],
  ["CC BY-SA 4.0", "licenses/by-sa/4.0/", "Q18199165"],
  ["CC0", "publicdomain/zero/1.0/", "Q6938433"],
  ["Public domain", "publicdomain/mark/1.0/", null],
] as const)(
  "requires matching %s rights and artist statements before fetching the thumbnail",
  async (label, path, license) => {
    const licenseUrl = "https://creativecommons.org/" + path;
    const copyrighted = label.startsWith("CC BY");
    const fetcher = fixture(
      {
        LicenseShortName: label,
        LicenseUrl: licenseUrl,
        Copyrighted: copyrighted ? "True" : "False",
      },
      {
        P275: license ? claim(license) : undefined,
        P6216: claim(copyrighted ? "Q50423863" : "Q19652"),
      },
    );
    expect(await readPortrait(resource, "Q123", signal)).toMatchObject({
      creator: "Sample Creator",
      source: descriptionurl,
      license: label,
      licenseUrl,
    });
    expect(fetcher).toHaveBeenCalledTimes(3);
    expect(fetcher.mock.calls[2][0]).toBe(thumburl);
    for (const [, options] of fetcher.mock.calls)
      expect(options).toMatchObject({
        credentials: "omit",
        referrerPolicy: "no-referrer",
        redirect: "error",
        signal,
      });
  },
);

it("rejects unsupported credits, licenses and restrictions before fetching any bytes of the photo", async () => {
  for (const fields of [
    { Artist: "Unknown" },
    { Artist: "<b>Author</b>" },
    { Credit: "Some website" },
    { LicenseShortName: "CC BY-NC 4.0" },
    { LicenseUrl: "https://example.invalid" },
    { Restrictions: "personality" },
    { Attribution: "Custom credit" },
    { Permission: "Additional terms" },
    { NonFree: "True" },
  ]) {
    const fetcher = fixture(fields);
    expect(await readPortrait(resource, "Q123", signal)).toBeNull();
    expect(fetcher).toHaveBeenCalledTimes(1);
  }
});

it("rejects unverified, conflicting and ambiguous statements", async () => {
  for (const claims of [
    { P180: claim("Q555") },
    { P180: [] },
    { P31: claim("Q42") },
    { P275: claim("Q18199165") },
    { P275: [...claim("Q20007257"), ...claim("Q6938433")] },
    { P6216: claim("Q19652") },
  ]) {
    const fetcher = fixture({}, claims);
    expect(await readPortrait(resource, "Q123", signal)).toBeNull();
    expect(fetcher).toHaveBeenCalledTimes(2);
  }
});

it("never follows foreign, mismatched or non-photo URLs", async () => {
  const fetcher = fixture();
  for (const uri of [
    "https://example.invalid/a.jpg",
    resource.replace(".jpg", ".svg"),
    resource + "?other",
    resource.replace("Test", "%2F"),
  ]) {
    expect(await readPortrait(uri, "Q123", signal)).toBeNull();
  }
  expect(fetcher).not.toHaveBeenCalled();
  for (const urls of [
    { thumburl: thumburl.replace("upload.wikimedia.org", "example.invalid") },
    { descriptionurl: descriptionurl.replace("Test", "Other") },
    { thumburl: thumburl.replaceAll("Test", "Other") },
  ]) {
    const api = fixture({}, {}, urls);
    expect(await readPortrait(resource, "Q123", signal)).toBeNull();
    expect(api).toHaveBeenCalledTimes(1);
  }
});
