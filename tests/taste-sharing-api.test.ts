import { it, vi, expect } from "vitest";
import { POST } from "@/app/api/v1/taste/sharing/route";
import { requireMember } from "@/modules/viewer";
import { setTasteSharing } from "@/modules/taste-sharing-repository";
import { unauthorized } from "@/lib/api/http";
vi.mock("@/modules/viewer", () => ({
  requireMember: vi.fn(async () => ({ id: "owner" })),
}));
vi.mock("@/modules/taste-sharing-repository", () => ({
  setTasteSharing: vi.fn(async (_id, shared) => ({ shared })),
}));
const send = (payload: unknown, q = "") =>
  POST(
    new Request("https://nerdo.test/api/v1/taste/sharing" + q, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),
  );
it("derives the owner and rejects unauthenticated and forged commands", async () => {
  vi.mocked(requireMember).mockRejectedValueOnce(unauthorized());
  expect((await send({ shared: true })).status).toBe(401);
  expect((await send({ shared: true, owner: "other" })).status).toBe(400);
  expect((await send({ shared: true }, "?id=other")).status).toBe(400);
  expect((await send({ shared: "false" })).status).toBe(400);
  expect(setTasteSharing).not.toHaveBeenCalled();
  for (const shared of [true, false]) {
    const response = await send({ shared });
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(await response.json()).toEqual({ data: { shared } });
    expect(setTasteSharing).toHaveBeenLastCalledWith("owner", shared);
  }
});
