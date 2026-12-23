import "server-only";
import { webClient } from "@/lib/supabase/client";
import { findProfile } from "./profile-repository";
import { authorize, exchange, origin, recent } from "@/providers/spotify";

type Entry = { until: number } & (
  { state: string; verifier: string } | { token: string }
);
const runtime = globalThis as typeof globalThis & {
  nerdoSpotify?: Map<string, Entry>;
};
const entries = (runtime.nerdoSpotify ??= new Map<string, Entry>());
export function localClient(headers: Headers) {
  if (
    process.env.NODE_ENV !== "development" ||
    headers.get("host") !== "127.0.0.1:3000" ||
    headers.has("authorization") ||
    headers.has("forwarded") ||
    ![null, "127.0.0.1:3000"].includes(headers.get("x-forwarded-host")) ||
    ![null, "127.0.0.1", "::ffff:127.0.0.1"].includes(
      headers.get("x-forwarded-for"),
    ) ||
    ![null, "http"].includes(headers.get("x-forwarded-proto"))
  )
    return;
  return process.env.SPOTIFY_CLIENT_ID?.trim();
}
export async function session() {
  const db = await webClient(true);
  const { data } = await db.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.session_id || !claims.sub) return;
  const {
    data: { user },
  } = await db.auth.getUser();
  if (
    !user ||
    user.is_anonymous ||
    user.id !== claims.sub ||
    !(await findProfile(user.id))
  )
    return;
  return user.id + ":" + claims.session_id;
}
function current(key: string) {
  for (const [id, v] of entries) if (v.until <= Date.now()) entries.delete(id);
  return entries.get(key);
}
export function connected(key: string) {
  const v = current(key);
  return !!v && "token" in v;
}
export async function start(key: string, client: string) {
  const { url, state, verifier } = await authorize(client);
  current(key);
  if (entries.size >= 128 && !entries.has(key)) throw new Error("Busy");
  entries.set(key, { state, verifier, until: Date.now() + 600000 });
  return url;
}
export async function finish(
  key: string,
  client: string,
  params: URLSearchParams,
) {
  const v = current(key);
  if (
    !v ||
    !("state" in v) ||
    !v.state ||
    params.getAll("state").length !== 1 ||
    params.get("state") !== v.state
  )
    return false;
  const pending = { until: v.until, state: "", verifier: "" };
  entries.set(key, pending);
  try {
    if (params.has("error") || params.getAll("code").length !== 1) return false;
    const grant = await exchange(client, params, v.state, v.verifier);
    if (current(key) !== pending) return false;
    entries.set(key, grant);
    return true;
  } finally {
    if (entries.get(key) === pending) entries.delete(key);
  }
}
export function disconnect(key: string) {
  entries.delete(key);
}
export async function listenHistory(key: string) {
  const v = current(key);
  if (!v || !("token" in v)) throw new Error("Disconnected");
  const tracks = await recent(v.token);
  if (current(key) !== v) throw new Error("Disconnected");
  return tracks;
}
export { origin };
