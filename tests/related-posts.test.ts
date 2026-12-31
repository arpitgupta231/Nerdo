import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, it, vi } from "vitest";
import { GET } from "@/app/api/v1/related-posts/route";
import { requireMember } from "@/modules/viewer";
import { relatedPosts } from "@/modules/related-posts-repository";
import { ApiError, unauthorized } from "@/lib/api/http";
import {
  RelatedPosts,
  RelatedPostsList,
} from "@/components/culture/related-posts";
import { useViewerScope } from "@/components/navigation";
import type { RelatedPostsData } from "@/modules/related-posts-contract";

vi.mock("@/components/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/components/navigation")>()),
  useViewerScope: vi.fn(() => null),
}));
vi.mock("@/modules/viewer", () => ({ requireMember: vi.fn() }));
vi.mock("@/modules/related-posts-repository", () => ({
  relatedPosts: vi.fn(),
}));
const viewer = "10000000-0000-4000-8000-000000000001";
const id = "10000000-0000-4000-8000-000000000002";
const data: RelatedPostsData = {
  posts: [
    {
      id,
      author: viewer,
      body: "Original review <script>unsafe</script>",
      handle: "test",
      audience: "private",
      created: "2026-12-31T18:30:00.000Z",
    },
  ],
};
const url = "http://localhost/api/v1/related-posts";
const get = (q: string) => GET(new Request(url + "?" + q));
beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(requireMember).mockResolvedValue({
    id: viewer,
    email: null,
    profile: { id: viewer, username: "test", display_name: "Test", bio: "" },
  });
  vi.mocked(relatedPosts).mockResolvedValue(data);
});

it.each(["title", "album", "artist"] as const)(
  "reads only the exact %s attachment under the verified viewer",
  async (kind) => {
    const response = await get("kind=" + kind + "&id=" + id);
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(await response.json()).toEqual({ data });
    expect(relatedPosts).toHaveBeenCalledWith(viewer, { kind, id });
  },
);

it.each([
  "kind=tv&id=" + id,
  "kind=album&id=123",
  "kind=artist&id=" + id + "&id=" + id,
  "kind=artist&id=" + id + "&viewer=" + id,
  "kind=title",
])("rejects malformed or impersonating parameters %s", async (q) => {
  expect((await get(q)).status).toBe(400);
  expect(requireMember).not.toHaveBeenCalled();
  expect(relatedPosts).not.toHaveBeenCalled();
});

it("shows no related content before authentication or onboarding", async () => {
  vi.mocked(requireMember)
    .mockRejectedValueOnce(unauthorized())
    .mockRejectedValueOnce(
      new ApiError(403, "onboarding_required", "Complete your profile first."),
    );
  for (let n = 0; n < 2; n++) {
    const response = await get("kind=title&id=" + id);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ data: { posts: [] } });
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  }
  expect(relatedPosts).not.toHaveBeenCalled();
});

it("does not suppress unrelated authorization failures", async () => {
  vi.mocked(requireMember).mockRejectedValueOnce(
    new ApiError(403, "forbidden", "Forbidden"),
  );
  expect((await get("kind=title&id=" + id)).status).toBe(403);
  expect(relatedPosts).not.toHaveBeenCalled();
});

it("keeps the guest/empty page uncluttered and renders authorized posts as text", () => {
  expect(
    renderToStaticMarkup(
      createElement(RelatedPostsList, { data: { posts: [] } }),
    ),
  ).toBe("");
  const html = renderToStaticMarkup(createElement(RelatedPostsList, { data }));
  expect(html).toContain("Related posts &amp; reviews");
  expect(html).toContain("@test");
  expect(html).toContain("/feed?member=" + viewer);
  expect(html).toContain("Only me");
  expect(html).toContain("1 Jan 2027, 00:00");
  expect(html).toMatch(/datetime="2026-12-31T18:30:00\.000Z"/i);
  expect(html).not.toContain("00:00 UTC");
  expect(html).toContain("&lt;script&gt;unsafe&lt;/script&gt;");
  expect(html).not.toContain("<script>");
});

it("remounts related posts when the viewer changes", () => {
  vi.mocked(useViewerScope).mockReturnValueOnce("first-viewer");
  const first = RelatedPosts({ kind: "title", id });
  vi.mocked(useViewerScope).mockReturnValueOnce("second-viewer");
  const second = RelatedPosts({ kind: "title", id });
  expect(first.key).toBe("first-viewer");
  expect(second.key).toBe("second-viewer");
});

it.each(["itunes-album", "itunes-artist"] as const)(
  "reads exact native %s tags",
  async (kind) => {
    expect((await get("kind=" + kind + "&id=42")).status).toBe(200);
    expect(relatedPosts).toHaveBeenCalledWith(viewer, { kind, id: "42" });
  },
);
it.each(["01", "9007199254740992", id])(
  "rejects invalid iTunes identities %s",
  async (key) => {
    expect((await get("kind=itunes-album&id=" + key)).status).toBe(400);
    expect(relatedPosts).not.toHaveBeenCalled();
  },
);
