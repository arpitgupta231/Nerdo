import { afterEach, expect, it, vi } from "vitest";
import { asViewer } from "./database";

const { disconnect, transact } = vi.hoisted(() => ({
  disconnect: vi.fn(async () => {}),
  transact: vi.fn(async () => "current"),
}));
vi.mock("@/generated/prisma/client", () => ({
  PrismaClient: class {
    $disconnect = disconnect;
    $transaction = transact;
  },
}));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

it("retires a stale Prisma generation once, then reuses the current client", async () => {
  const url = "postgresql://localhost/nerdo";
  vi.stubEnv("DATABASE_URL", url);
  vi.stubGlobal("nerdoDbUrl", url);
  vi.stubGlobal("nerdoDb", { $disconnect: disconnect });
  const read = () => asViewer("owner", async () => "current");
  await expect(read()).resolves.toBe("current");
  await expect(read()).resolves.toBe("current");
  expect(disconnect).toHaveBeenCalledTimes(1);
  expect(transact).toHaveBeenCalledTimes(2);
});

it("reports a Postgres permission failure without exposing database details", async () => {
  vi.stubEnv("DATABASE_URL", "postgresql://localhost/nerdo");
  vi.stubGlobal("nerdoDb", undefined);
  vi.stubGlobal("nerdoDbUrl", undefined);
  transact.mockRejectedValueOnce(
    Object.assign(new Error("private"), {
      code: "P2039",
      meta: { driverAdapterError: { cause: { originalCode: "42501" } } },
    }),
  );
  await expect(asViewer("owner", async () => null)).rejects.toMatchObject({
    status: 403,
    code: "forbidden",
    message: "Profile change refused.",
  });
});
