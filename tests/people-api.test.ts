import { beforeEach, expect, it, vi } from "vitest";
import { GET } from "@/app/api/v1/people/route";
import { ApiError, unauthorized } from "@/lib/api/http";
import { requireMember } from "@/modules/viewer";

const mocks = vi.hoisted(() => ({
  asViewer: vi.fn(),
  query: vi.fn(),
}));
vi.mock("@/lib/database", () => ({ asViewer: mocks.asViewer }));
vi.mock("@/modules/viewer", () => ({ requireMember: vi.fn() }));

const me = "10000000-0000-4000-8000-000000000001";
const person = {
  id: "10000000-0000-4000-8000-000000000002",
  handle: "luna",
  following: true,
  mutual: false,
};
const url = "http://localhost/api/v1/people";

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(requireMember).mockResolvedValue({
    id: me,
    email: null,
    profile: { id: me, username: "reader", display_name: "Reader", bio: "" },
  });
  mocks.asViewer.mockImplementation(async (_owner, work) =>
    work({ $queryRaw: mocks.query }),
  );
});

it("requires verified identity and a completed profile before accessing the directory", async () => {
  vi.mocked(requireMember)
    .mockRejectedValueOnce(unauthorized())
    .mockRejectedValueOnce(
      new ApiError(403, "onboarding_required", "Complete your profile first."),
    );
  expect((await GET(new Request(url + "?q=luna"))).status).toBe(401);
  expect((await GET(new Request(url + "?q=luna"))).status).toBe(403);
  expect(mocks.asViewer).not.toHaveBeenCalled();
});

it.each([
  "",
  "?q=",
  "?q=a&q=b",
  "?q=a&all=1",
  "?q=two+words",
  "?q=%",
  "?q=" + "x".repeat(25),
])("rejects invalid and ambiguous directory queries %s", async (query) => {
  expect((await GET(new Request(url + query))).status).toBe(400);
  expect(mocks.asViewer).not.toHaveBeenCalled();
});

it("does not query or reveal the directory before viewer participation", async () => {
  mocks.query.mockResolvedValueOnce([{ participating: false }]);
  const response = await GET(new Request(url + "?q=luna"));
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({
    data: { participating: false, people: [] },
  });
  expect(mocks.asViewer).toHaveBeenCalledWith(me, expect.any(Function));
  expect(mocks.query).toHaveBeenCalledTimes(1);
  expect(response.headers.get("Cache-Control")).toBe("private, no-store");
});

it("uses the same member-scoped RLS directory and binds normalized handle search", async () => {
  mocks.query
    .mockResolvedValueOnce([{ participating: true }])
    .mockResolvedValueOnce([person]);
  const response = await GET(new Request(url + "?q=%40LuNa"));
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({
    data: { participating: true, people: [person] },
  });
  expect(mocks.asViewer).toHaveBeenCalledWith(me, expect.any(Function));
  const [parts, ...values] = mocks.query.mock.calls[1];
  const sql = (parts as TemplateStringsArray).join(" ");
  expect(values).toEqual(["luna", "luna"]);
  expect(sql).toContain("expression.members");
  expect(sql).toContain("expression.mutual(m.id)");
  expect(sql).toContain("m.id<>auth.uid()");
  expect(sql).toContain("limit 20");
  expect(sql).not.toContain("public.profiles");
  expect(sql).not.toContain("email");
});
