import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type Prisma } from "@/generated/prisma/client";
import { getDatabaseUrl } from "./env";
import { ApiError } from "./api/http";

const shared = globalThis as typeof globalThis & { nerdoDb?: PrismaClient };
function client() {
  return (shared.nerdoDb ??= new PrismaClient({
    adapter: new PrismaPg({
      connectionString: getDatabaseUrl(),
      max: 4,
      connectionTimeoutMillis: 8000,
      idleTimeoutMillis: 30000,
    }),
  }));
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
    if (code === "P1010")
      throw new ApiError(403, "forbidden", "Profile change refused.");
    // Do not expose Prisma diagnostics, SQL or connection details to Next.js.
    throw new ApiError(503, "unavailable", "Profile database unavailable.");
  }
}
