import "server-only";
import type { AlbumSource } from "@/modules/album-contract";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, Prisma } from "@/generated/prisma/client";
import type { TitleInput, Title } from "@/modules/culture-types";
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
      throw new ApiError(403, "forbidden", "This action is not allowed.");
    if (code === "P2003" || cause?.originalCode === "23503")
      throw new ApiError(
        409,
        "conflict",
        "This record is no longer available.",
      );
    // Do not expose Prisma diagnostics, SQL or connection details to Next.js.
    console.error(
      "Member database operation failed",
      typeof code === "string" && /^P\d{4}$/.test(code) ? code : "unknown",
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
type AlbumIdentity = { id: string; target: AlbumSource };
async function albumRow(tx: Prisma.TransactionClient, source: AlbumSource) {
  const [row] = await tx.$queryRaw<AlbumIdentity[]>`
 select i.title_id as id,jsonb_build_object('provider',coalesce(g.provider,i.provider),
 'id',coalesce(g.external_id,i.external_id)) as target
 from public.catalog_identifiers i left join public.catalog_identifiers g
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
  title: string,
  collection?: string,
) {
  try {
    return await client().$transaction(async (tx) => {
      const batch = JSON.stringify([
        {
          kind: "album",
          externalId: source.id,
          title,
          overview: "",
          genres: [],
          directors: [],
          cast: [],
        },
      ]);
      let row = await albumRow(tx, source);
      if (!row) {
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
