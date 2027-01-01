import { afterEach, expect, it, vi } from "vitest";
import { asViewer } from "./database";
import { getDatabasePoolMax } from "./env";
import { saveProfile } from "../modules/profile-repository";
import { ApiError } from "./api/http";
import { supabaseRootCa } from "./supabase-ca";

const { adapter, disconnect, transact } = vi.hoisted(() => ({
  adapter: vi.fn(),
  disconnect: vi.fn(async () => {}),
  transact: vi.fn(async () => "current"),
}));
vi.mock("@prisma/adapter-pg", () => ({
  PrismaPg: class {
    constructor(options: unknown) {
      adapter(options);
    }
  },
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
    message: "This action is not allowed.",
  });
});

it("maps stale foreign keys to a safe conflict", async () => {
  vi.stubEnv("DATABASE_URL", "postgresql://localhost/nerdo");
  vi.stubGlobal("nerdoDb", undefined);
  vi.stubGlobal("nerdoDbUrl", undefined);
  transact.mockRejectedValueOnce(
    Object.assign(new Error("private"), {
      code: "P2010",
      meta: { driverAdapterError: { cause: { originalCode: "23503" } } },
    }),
  );
  await expect(asViewer("owner", async () => null)).rejects.toMatchObject({
    status: 409,
    code: "conflict",
    message: "This record is no longer available.",
  });
});

function configurePool(max: string | undefined = undefined) {
  vi.stubEnv("DATABASE_URL", "postgresql://localhost/nerdo");
  vi.stubEnv("DATABASE_POOL_MAX", max);
  vi.stubGlobal("nerdoDb", undefined);
  vi.stubGlobal("nerdoDbUrl", undefined);
  vi.stubGlobal("nerdoDbPoolMax", undefined);
}

it("keeps the production pool alive across concurrent API and page bundle reads", async () => {
  configurePool();
  vi.stubEnv("NODE_ENV", "production");
  vi.stubGlobal("nerdoDbUrl", "postgresql://localhost/nerdo");
  vi.stubGlobal("nerdoDbPoolMax", 4);
  vi.stubGlobal("nerdoDb", { $transaction: transact, $disconnect: disconnect });
  const read = () => asViewer("owner", async () => "current");
  await Promise.all([read(), read()]);
  expect(transact).toHaveBeenCalledTimes(2);
  expect(adapter).not.toHaveBeenCalled();
  expect(disconnect).not.toHaveBeenCalled();
});

it("bounds each process pool and reuses only matching configuration", async () => {
  configurePool();
  const read = () => asViewer("owner", async () => "current");
  expect(getDatabasePoolMax()).toBe(4);
  await read();
  await read();
  expect(adapter).toHaveBeenCalledTimes(1);
  expect(adapter).toHaveBeenLastCalledWith({
    connectionString: "postgresql://localhost/nerdo",
    max: 4,
    connectionTimeoutMillis: 8000,
    idleTimeoutMillis: 30000,
  });

  vi.stubEnv("DATABASE_POOL_MAX", "2");
  await read();
  await read();
  expect(adapter).toHaveBeenCalledTimes(2);
  expect(adapter).toHaveBeenLastCalledWith(expect.objectContaining({ max: 2 }));
  expect(disconnect).toHaveBeenCalledTimes(1);
});

it.each(["", "0", "5", "10000", "2.0", " 2", "2e0", "Infinity"])(
  "rejects invalid pool configuration %j before creating a client",
  async (max) => {
    configurePool(max);
    expect(() => getDatabasePoolMax()).toThrow("Invalid database pool limit");
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      await expect(asViewer("owner", async () => null)).rejects.toMatchObject({
        code: "unavailable",
        status: 503,
        message: "Member database unavailable.",
      });
      expect(adapter).not.toHaveBeenCalled();
    } finally {
      log.mockRestore();
    }
  },
);

const username = { username: "reader", display_name: "Reader", bio: "" };
const unique = (fields: unknown) =>
  Object.assign(new Error("private database diagnostics"), {
    code: "P2002",
    meta: { modelName: "Profile", target: fields },
  });

it.each([
  unique(["username"]),
  unique("profiles_username_key"),
  unique({ fields: ["username"] }),
  Object.assign(new Error("private database diagnostics"), {
    code: "P2002",
    meta: {
      modelName: "Profile",
      driverAdapterError: {
        cause: {
          originalCode: "23505",
          constraint: { fields: ["username"] },
        },
      },
    },
  }),
  Object.assign(new Error("private database diagnostics"), {
    code: "23505",
    constraint: "profiles_username_key",
  }),
])("maps verified username claims only during profile save", async (error) => {
  configurePool();
  transact.mockRejectedValueOnce(error);
  await expect(saveProfile("owner", username)).rejects.toMatchObject({
    status: 409,
    code: "username_taken",
    message: "That username is taken.",
  });
});

it.each([
  unique(["id"]),
  unique(["username", "id"]),
  unique(undefined),
  unique("library_entries_user_id_title_id_key"),
  Object.assign(new Error("private database diagnostics"), {
    code: "P2002",
    meta: { modelName: "AnotherModel", target: ["username"] },
  }),
])("does not mislabel other profile unique conflicts", async (error) => {
  configurePool();
  transact.mockRejectedValueOnce(error);
  await expect(saveProfile("owner", username)).rejects.toMatchObject({
    status: 409,
    code: "conflict",
    message: "This record already exists.",
  });
});

it.each([
  unique(["username"]),
  Object.assign(new Error("private database diagnostics"), {
    code: "P2002",
  }),
  Object.assign(new Error("private database diagnostics"), {
    code: "P2010",
    meta: { code: "23505" },
  }),
  Object.assign(new Error("private database diagnostics"), {
    code: "P2010",
    meta: { driverAdapterError: { cause: { originalCode: "23505" } } },
  }),
  Object.assign(new Error("private database diagnostics"), { code: "23505" }),
])(
  "maps unique conflicts outside a profile save to a safe generic conflict",
  async (error) => {
    configurePool();
    transact.mockRejectedValueOnce(error);
    await expect(asViewer("owner", async () => null)).rejects.toMatchObject({
      status: 409,
      code: "conflict",
      message: "This record already exists.",
    });
  },
);

it("preserves explicit errors from an authenticated operation", async () => {
  configurePool();
  const error = new ApiError(400, "invalid_request", "Check fields.");
  transact.mockRejectedValueOnce(error);
  await expect(asViewer("owner", async () => null)).rejects.toBe(error);
});

it.each([
  [
    Object.assign(new Error("private connection string"), {
      code: "SELF_SIGNED_CERT_IN_CHAIN",
    }),
    "SELF_SIGNED_CERT_IN_CHAIN",
  ],
  [
    new Error("private", {
      cause: Object.assign(new Error("private"), {
        code: "UNABLE_TO_VERIFY_LEAF_SIGNATURE",
      }),
    }),
    "UNABLE_TO_VERIFY_LEAF_SIGNATURE",
  ],
  [
    Object.assign(new Error("private"), {
      code: "P2010",
      meta: { driverAdapterError: { cause: { originalCode: "28P01" } } },
    }),
    "28P01",
  ],
  [
    Object.assign(new Error("private"), {
      meta: { driverAdapterError: { cause: { kind: "TLSConnectionError" } } },
    }),
    "TLSConnectionError",
  ],
  [
    Object.assign(new Error("private"), {
      code: "postgresql://user:private@host/db",
      meta: { driverAdapterError: { cause: { kind: "private" } } },
    }),
    "unknown",
  ],
])("logs only safe database diagnostic categories", async (error, expected) => {
  configurePool();
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  try {
    transact.mockRejectedValueOnce(error);
    await expect(asViewer("owner", async () => null)).rejects.toMatchObject({
      status: 503,
      code: "unavailable",
      message: "Member database unavailable.",
    });
    expect(log).toHaveBeenCalledExactlyOnceWith(
      "Member database operation failed",
      expected,
    );
  } finally {
    log.mockRestore();
  }
});

it("identifies invalid hosted TLS configuration without logging the URL", async () => {
  configurePool();
  vi.stubEnv("DATABASE_URL", "postgresql://user:private@host/db");
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  try {
    await expect(asViewer("owner", async () => null)).rejects.toMatchObject({
      status: 503,
      code: "unavailable",
      message: "Member database unavailable.",
    });
    expect(adapter).not.toHaveBeenCalled();
    expect(log).toHaveBeenCalledExactlyOnceWith(
      "Member database operation failed",
      "invalid_config",
    );
  } finally {
    log.mockRestore();
  }
});

it("uses the verified bundled CA in strict TLS without a runtime file lookup", async () => {
  configurePool();
  const url =
    "postgresql://postgres.project:encoded%40password@aws-0-ap-south-1.pooler.supabase.com:5432/postgres";
  vi.stubEnv(
    "DATABASE_URL",
    url + "?sslmode=verify-full&sslrootcert=certs/prod-ca-2021.crt",
  );
  await expect(asViewer("owner", async () => "current")).resolves.toBe(
    "current",
  );
  expect(adapter).toHaveBeenCalledExactlyOnceWith({
    connectionString: url,
    ssl: { ca: supabaseRootCa, rejectUnauthorized: true },
    max: 4,
    connectionTimeoutMillis: 8000,
    idleTimeoutMillis: 30000,
  });
});

it.each([
  "sslmode=verify-full&sslrootcert=certs/prod-ca-2021.crt&sslmode=disable",
  "sslmode=verify-full&sslrootcert=certs/prod-ca-2021.crt&ssl=false",
  "sslmode=verify-full&sslrootcert=certs/prod-ca-2021.crt&sslrootcert=other",
  "sslmode=verify-full&sslrootcert=certs/prod-ca-2021.crt&host=other",
])("rejects ambiguous bundled-CA TLS parameters", async (params) => {
  configurePool();
  vi.stubEnv(
    "DATABASE_URL",
    "postgresql://postgres.project:password@aws-0-ap-south-1.pooler.supabase.com:5432/postgres?" +
      params,
  );
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  try {
    await expect(asViewer("owner", async () => null)).rejects.toMatchObject({
      status: 503,
      code: "unavailable",
    });
    expect(adapter).not.toHaveBeenCalled();
    expect(log).toHaveBeenCalledExactlyOnceWith(
      "Member database operation failed",
      "invalid_config",
    );
  } finally {
    log.mockRestore();
  }
});

it("does not apply the bundled CA to a non-Supabase host", async () => {
  configurePool();
  vi.stubEnv(
    "DATABASE_URL",
    "postgresql://postgres:password@example.com:5432/postgres?sslmode=verify-full&sslrootcert=certs/prod-ca-2021.crt",
  );
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  try {
    await expect(asViewer("owner", async () => null)).rejects.toMatchObject({
      status: 503,
      code: "unavailable",
    });
    expect(adapter).not.toHaveBeenCalled();
  } finally {
    log.mockRestore();
  }
});
