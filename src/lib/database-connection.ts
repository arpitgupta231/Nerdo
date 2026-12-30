import "server-only";
import { DatabaseConfigurationError } from "./env";
import { supabaseRootCa } from "./supabase-ca";

const bundledCaPath = "certs/prod-ca-2021.crt";

// Accept the existing hosted URI opt-in but supply the public CA in memory.
// pg replaces explicit SSL settings when TLS query parameters are present.
export function databaseConnectionOptions(connectionString: string) {
  const url = new URL(connectionString);
  const params = url.searchParams;
  if (!params.getAll("sslrootcert").includes(bundledCaPath))
    return { connectionString };

  // This special case is intentionally limited to Supabase's shared pooler.
  // Reject conflicting or repeated parameters rather than weakening verification.
  if (
    !/^[a-z0-9-]+\.pooler\.supabase\.com$/.test(url.hostname) ||
    params.getAll("sslmode").length !== 1 ||
    params.get("sslmode") !== "verify-full" ||
    params.getAll("sslrootcert").length !== 1 ||
    [...params.keys()].some((key) => key !== "sslmode" && key !== "sslrootcert")
  )
    throw new DatabaseConfigurationError("Invalid bundled CA configuration");

  params.delete("sslmode");
  params.delete("sslrootcert");
  return {
    connectionString: url.toString(),
    ssl: { ca: supabaseRootCa, rejectUnauthorized: true },
  };
}
