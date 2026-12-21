import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type Prisma } from "@/generated/prisma/client";
import { getDatabaseUrl } from "./env";
import { ApiError } from "./api/http";

const shared = globalThis as typeof globalThis & {
  nerdoDb?: PrismaClient;
  nerdoDbUrl?: string;
};
function client() {
  const connectionString = getDatabaseUrl();
  // Next dev preserves globals when it reloads the generated Prisma module.
  // A client from the previous generation still builds queries with the old defaults.
  const previous = shared.nerdoDb;
  if (
    previous?.constructor === PrismaClient &&
    shared.nerdoDbUrl === connectionString
  )
    return previous;
  const current = new PrismaClient({
    adapter: new PrismaPg({
      connectionString,
      max: 4,
      connectionTimeoutMillis: 8000,
      idleTimeoutMillis: 30000,
    }),
  });
  shared.nerdoDb = current;
  shared.nerdoDbUrl = connectionString;
  void previous
    ?.$disconnect()
    .catch(() => console.error("Failed to retire Prisma client"));
  return current;
}

// The pool login may bypass RLS. Never expose the unscoped client to repositories.
export async function asViewer<T>(
  id: string,
  work: (db: Prisma.TransactionClient) => Promise<T>,
) {
  try {
    return await client().$transaction(
      async (tx) => {
        await tx.$executeRaw`SET LOCAL ROLE authenticated`;
        await tx.$queryRaw`SELECT set_config('request.jwt.claim.sub', ${id}, true)`;
        return work(tx);
      },
      { maxWait: 10000, timeout: 10000 },
    );
  } catch (error) {
    if (error instanceof ApiError) throw error;
    const code = error instanceof Error && "code" in error ? error.code : null;
    if (code === "P2002")
      throw new ApiError(409, "username_taken", "That username is taken.");
    const cause = (
      error as {
        meta?: { driverAdapterError?: { cause?: { originalCode?: string } } };
      } | null
    )?.meta?.driverAdapterError?.cause;
    if (code === "P1010" || cause?.originalCode === "42501")
      throw new ApiError(403, "forbidden", "Profile change refused.");
    // Do not expose Prisma diagnostics, SQL or connection details to Next.js.
    console.error(
      "Profile database operation failed",
      typeof code === "string" && /^P\d{4}$/.test(code) ? code : "unknown",
    );
    throw new ApiError(503, "unavailable", "Profile database unavailable.");
  }
}
