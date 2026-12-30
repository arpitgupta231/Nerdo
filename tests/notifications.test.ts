import { beforeEach, expect, it, vi } from "vitest";
import { GET, POST } from "@/app/api/v1/notifications/route";
import { requireMember } from "@/modules/viewer";
import {
  readNotifications,
  markNotificationsRead,
} from "@/modules/notification-repository";
import { unauthorized } from "@/lib/api/http";

vi.mock("@/modules/viewer", () => ({ requireMember: vi.fn() }));
vi.mock("@/modules/notification-repository", () => ({
  readNotifications: vi.fn(),
  markNotificationsRead: vi.fn(),
}));
const id = "10000000-0000-4000-8000-000000000001";
const item = "10000000-0000-4000-8000-000000000002";
const path = "http://localhost/api/v1/notifications";
const post = (command: unknown) =>
  POST(
    new Request(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(command),
    }),
  );
beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(requireMember).mockResolvedValue({
    id,
    email: null,
    profile: { id, username: "fixture", display_name: "Fixture", bio: "" },
  });
  vi.mocked(readNotifications).mockResolvedValue({ items: [], unread: 0 });
  vi.mocked(markNotificationsRead).mockResolvedValue({ ok: true });
});
it("gets only the verified recipient with private no-store response", async () => {
  const result = await GET(new Request(path));
  expect(result.status).toBe(200);
  expect(result.headers.get("Cache-Control")).toBe("private, no-store");
  expect(await result.json()).toEqual({ data: { items: [], unread: 0 } });
  expect(readNotifications).toHaveBeenCalledWith(id);
});
it("rejects unauthenticated reads and writes", async () => {
  vi.mocked(requireMember).mockRejectedValue(unauthorized());
  expect((await GET(new Request(path))).status).toBe(401);
  expect((await post({ ids: [item] })).status).toBe(401);
  expect(readNotifications).not.toHaveBeenCalled();
  expect(markNotificationsRead).not.toHaveBeenCalled();
});
it("marks only verified member's IDs, idempotently", async () => {
  for (let n = 0; n < 2; n++)
    expect((await post({ ids: [item] })).status).toBe(200);
  expect(markNotificationsRead).toHaveBeenCalledTimes(2);
  expect(markNotificationsRead).toHaveBeenCalledWith(id, [item]);
});
it.each([
  { ids: [] },
  { ids: ["bad"] },
  { ids: Array(26).fill(item) },
  { ids: [item], recipient: id },
])("rejects malformed requests %j", async (command) => {
  expect((await post(command)).status).toBe(400);
  expect(markNotificationsRead).not.toHaveBeenCalled();
});
it("rejects spoofed recipient queries", async () => {
  expect((await GET(new Request(path + "?recipient=" + item))).status).toBe(
    400,
  );
  expect(readNotifications).not.toHaveBeenCalled();
});
