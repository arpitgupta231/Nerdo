import {
  localClient,
  session,
  origin,
  start,
  finish,
  disconnect,
  listenHistory,
} from "@/modules/spotify";
const headers = {
  "Cache-Control": "private, no-store",
  "Referrer-Policy": "no-referrer",
};
function go(location: string) {
  return new Response(null, {
    status: 303,
    headers: { ...headers, Location: location },
  });
}
async function handle(request: Request) {
  const client = localClient(request.headers);
  if (!client) return new Response(null, { status: 404, headers });
  const post = request.method === "POST";
  if (post && request.headers.get("origin") !== origin)
    return new Response(null, { status: 403, headers });
  const params = new URL(request.url).searchParams;
  const action = params.get("action");
  try {
    const key = await session();
    if (!key) return new Response(null, { status: 401, headers });
    if (!post)
      return go(
        (await finish(key, client, params))
          ? "/spotify"
          : params.get("error") === "access_denied"
            ? "/spotify?failed=denied"
            : "/spotify?failed=1",
      );
    if (action === "connect") return go(await start(key, client));
    if (action === "disconnect") {
      disconnect(key);
      return go("/spotify?disconnected=1");
    }
    if (action === "recent") {
      const tracks = await listenHistory(key);
      return tracks
        ? Response.json(tracks, { headers })
        : new Response(null, { status: 401, headers });
    }
    return new Response(null, { status: 400, headers });
  } catch {
    return post && action === "recent"
      ? new Response(null, { status: 503, headers })
      : go("/spotify?failed=1");
  }
}
export const GET = handle;
export const POST = handle;
