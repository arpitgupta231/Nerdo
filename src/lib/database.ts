import "server-only";
import type { AlbumSource } from "@/modules/album-contract";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, Prisma } from "@/generated/prisma/client";
import type { TitleInput, Title } from "@/modules/culture-types";
import {
  DatabaseConfigurationError,
  getDatabasePoolMax,
  getDatabaseUrl,
} from "./env";
import { ApiError } from "./api/http";
import { databaseConnectionOptions } from "./database-connection";

const shared = globalThis as typeof globalThis & {
  nerdoDb?: PrismaClient;
  nerdoDbUrl?: string;
  nerdoDbPoolMax?: number;
};
function client() {
  const connectionString = getDatabaseUrl();
  const max = getDatabasePoolMax();
  // Production page and API bundles can load distinct constructors from the
  // same build. Retiring that shared pool interrupts concurrent refreshes.
  // Keep the generation check for development hot reloads.
  const previous = shared.nerdoDb;
  if (
    previous &&
    (process.env.NODE_ENV === "production" ||
      previous.constructor === PrismaClient) &&
    shared.nerdoDbUrl === connectionString &&
    shared.nerdoDbPoolMax === max
  )
    return previous;
  const current = new PrismaClient({
    adapter: new PrismaPg({
      ...databaseConnectionOptions(connectionString),
      max,
      connectionTimeoutMillis: 8000,
      idleTimeoutMillis: 30000,
    }),
  });
  shared.nerdoDb = current;
  shared.nerdoDbUrl = connectionString;
  shared.nerdoDbPoolMax = max;
  void previous
    ?.$disconnect()
    .catch(() => console.error("Failed to retire Prisma client"));
  return current;
}

type DbFailure = Error & {
  code?: unknown;
  constraint?: unknown;
  cause?: unknown;
  meta?: {
    code?: unknown;
    modelName?: unknown;
    target?: unknown;
    driverAdapterError?: {
      cause?: {
        originalCode?: unknown;
        kind?: unknown;
        constraint?: unknown;
      };
    };
  };
};

const connectionCodes = new Set([
  "SELF_SIGNED_CERT_IN_CHAIN",
  "UNABLE_TO_VERIFY_LEAF_SIGNATURE",
  "UNABLE_TO_GET_ISSUER_CERT_LOCALLY",
  "DEPTH_ZERO_SELF_SIGNED_CERT",
  "CERT_HAS_EXPIRED",
  "ERR_TLS_CERT_ALTNAME_INVALID",
  "ENOTFOUND",
  "EAI_AGAIN",
  "ECONNREFUSED",
  "ECONNRESET",
  "ETIMEDOUT",
  "ENOENT",
  "28P01",
  "08001",
  "08006",
  "53300",
]);

function safeDatabaseDiagnostic(error: unknown): string {
  if (error instanceof DatabaseConfigurationError) return "invalid_config";
  if (!(error instanceof Error)) return "unknown";
  const failure = error as DbFailure;
  const adapter = failure.meta?.driverAdapterError?.cause;
  const cause = failure.cause;
  const causeCode =
    cause instanceof Error ? (cause as DbFailure).code : undefined;
  for (const value of [
    adapter?.originalCode,
    causeCode,
    failure.meta?.code,
    failure.code,
  ]) {
    if (typeof value === "string" && connectionCodes.has(value)) return value;
  }
  // Driver categories are fixed strings, not messages or connection metadata.
  switch (adapter?.kind) {
    case "AuthenticationFailed":
    case "DatabaseNotReachable":
    case "TLSConnectionError":
    case "ConnectionClosed":
    case "SocketTimeout":
      return adapter.kind;
  }
  return typeof failure.code === "string" && /^P\d{4}$/.test(failure.code)
    ? failure.code
    : "unknown";
}

function usernameConstraint(value: unknown): boolean {
  if (value === "profiles_username_key" || value === "username") return true;
  if (Array.isArray(value))
    return value.length === 1 && value[0] === "username";
  if (typeof value !== "object" || value === null) return false;
  const target = value as { fields?: unknown; index?: unknown };
  return (
    (Array.isArray(target.fields) &&
      target.fields.length === 1 &&
      target.fields[0] === "username") ||
    target.index === "profiles_username_key"
  );
}

// The pool login may bypass RLS. Never expose the unscoped client to repositories.
export async function asViewer<T>(
  id: string,
  work: (db: Prisma.TransactionClient) => Promise<T>,
  operation?: "save-profile",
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
    const failure = error instanceof Error ? (error as DbFailure) : null;
    const code = failure?.code;
    const meta = failure?.meta;
    const cause = meta?.driverAdapterError?.cause;
    const hasSqlState = (state: string) =>
      code === state || meta?.code === state || cause?.originalCode === state;
    if (code === "P2002" || hasSqlState("23505")) {
      // Only the profile save operation may disclose a claimed username,
      // and only when the constraint was identified unambiguously. Never
      // classify arbitrary unique conflicts by matching an error message.
      if (
        operation === "save-profile" &&
        (meta?.modelName === undefined || meta.modelName === "Profile") &&
        [meta?.target, cause?.constraint, failure?.constraint].some(
          usernameConstraint,
        )
      )
        throw new ApiError(409, "username_taken", "That username is taken.");
      throw new ApiError(409, "conflict", "This record already exists.");
    }
    if (code === "P1010" || hasSqlState("42501"))
      throw new ApiError(403, "forbidden", "This action is not allowed.");
    if (code === "P2003" || hasSqlState("23503"))
      throw new ApiError(
        409,
        "conflict",
        "This record is no longer available.",
      );
    // Do not expose Prisma diagnostics, SQL or connection details to Next.js.
    console.error(
      "Member database operation failed",
      safeDatabaseDiagnostic(error),
    );
    throw new ApiError(503, "unavailable", "Member database unavailable.");
  }
}

// Only these fixed statements run under the importer login. Never pass a client to callers.
export async function catalogRows(
  provider: string,
  input: TitleInput[] | string,
) {
  try {
    return await client().$transaction(
      async (tx) => {
        const batch = JSON.stringify(typeof input === "string" ? [] : input);
        const id = typeof input === "string" ? input : null;
        if (!id)
          await tx.$executeRaw`select private.import_titles(${provider},${batch}::jsonb)`;
        const source = id
          ? Prisma.sql`where i.provider=${provider} and i.title_id=${id}::uuid`
          : Prisma.sql`join jsonb_array_elements(${batch}::jsonb) with ordinality b(item,ord)
 on i.kind=b.item->>'kind' and i.external_id=b.item->>'externalId'
 where i.provider=${provider} order by b.ord`;
        return tx.$queryRaw<{ title: Title; externalId: string }[]>`
 select i.external_id as "externalId", jsonb_build_object(
 'id',t.id,'kind',t.kind,'title',t.title,'overview',t.overview,'poster',t.poster,
 'backdrop',t.backdrop,'date',t.date,'genres',t.genres,'directors',t.directors,
 'cast',t."cast",'average',t.average,'ratingCount',t.rating_count) as title
 from public.catalog_identifiers i join public.catalog_titles t on t.id=i.title_id
 ${source}`;
      },
      { timeout: 10000 },
    );
  } catch {
    throw new ApiError(503, "unavailable", "Catalogue storage unavailable.");
  }
}

// Fixed importer statements only. Private ratings always run through asViewer.
type AlbumIdentity = {
  id: string;
  target: AlbumSource;
  needsMetadata: boolean;
};
async function albumRow(tx: Prisma.TransactionClient, source: AlbumSource) {
  const [row] = await tx.$queryRaw<AlbumIdentity[]>`
 select i.title_id as id,
 (t.title=('Album edition ' || i.external_id) or coalesce(to_jsonb(t)->'artists' = '[]'::jsonb,false)) as "needsMetadata",
 jsonb_build_object('provider',coalesce(g.provider,i.provider),
 'id',coalesce(g.external_id,i.external_id)) as target
 from public.catalog_identifiers i join public.catalog_titles t on t.id=i.title_id left join public.catalog_identifiers g
 on g.title_id=i.title_id and g.provider='musicbrainz' and g.kind='album'
 where i.kind='album' and i.provider=${source.provider} and i.external_id=${source.id}`;
  return row;
}

export async function findAlbum(source: AlbumSource) {
  try {
    return await albumRow(client(), source);
  } catch {
    throw new ApiError(
      503,
      "unavailable",
      "Album ratings are temporarily unavailable.",
    );
  }
}

export async function importAlbum(
  source: AlbumSource,
  metadata: {
    title: string;
    date: string | null;
    artists: string[];
    genres: string[];
  },
  collection?: string,
) {
  try {
    return await client().$transaction(async (tx) => {
      const batch = JSON.stringify([
        {
          kind: "album",
          externalId: source.id,
          ...metadata,
          overview: "",
          directors: [],
          cast: [],
        },
      ]);
      let row = await albumRow(tx, source);
      if (
        !row ||
        (row.needsMetadata &&
          row.target.provider === source.provider &&
          row.target.id === source.id)
      ) {
        await tx.$executeRaw`select private.import_titles(${source.provider},${batch}::jsonb)`;
        row = await albumRow(tx, source);
      }
      if (
        !row ||
        row.target.provider !== source.provider ||
        row.target.id !== source.id
      )
        throw new ApiError(
          409,
          "conflict",
          "Album identity changed. Reload the album.",
        );
      if (collection) {
        await tx.$executeRaw`insert into public.catalog_identifiers(provider,kind,external_id,title_id)
 values ('itunes','album',${collection},${row.id}::uuid) on conflict do nothing`;
        const alias = await albumRow(tx, {
          provider: "itunes",
          id: collection,
        });
        if (alias?.id !== row.id)
          throw new ApiError(409, "conflict", "The album link needs review.");
      }
      return row;
    });
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(503, "unavailable", "Album storage unavailable.");
  }
}

export async function albumDestination(id: string) {
  try {
    const [source] = await client().$queryRaw<AlbumSource[]>`
 select provider,external_id as id from public.catalog_identifiers
 where kind='album' and title_id=${id}::uuid and provider in ('musicbrainz','itunes')
 order by (provider='musicbrainz') desc limit 1`;
    return source;
  } catch {
    throw new ApiError(503, "unavailable", "Catalogue storage unavailable.");
  }
}

// Historical catalogue links: only previously verified persisted aliases,
// never external lookups or name matching. Public metadata only.
export async function historicalAlbumRecord(id: string) {
  try {
    const [row] = await client().$queryRaw<
      { name: string; editions: string[] }[]
    >`
    select t.title as name, array(select i.external_id
      from public.catalog_identifiers i
      where i.title_id=t.id and i.kind='album' and i.provider='itunes'
      order by i.external_id limit 10) editions
    from public.catalog_identifiers original
    join public.catalog_titles t on t.id=original.title_id
    where original.provider='musicbrainz' and original.kind='album' and original.external_id=${id}`;
    return row ?? { name: null, editions: [] };
  } catch {
    throw new ApiError(
      503,
      "unavailable",
      "Stored album information unavailable.",
    );
  }
}
