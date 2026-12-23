import "server-only";
import { webClient } from "@/lib/supabase/client";
import { findProfile } from "./profile-repository";
import { authorize, exchange, origin, recent } from "@/providers/spotify";

type Entry = { until: number } & (
  { state: string; verifier: string } | { token: string }
);
const runtime = globalThis as typeof globalThis & {
  spotifyTimers?: Map<string, NodeJS.Timeout>;
  nerdoSpotify?: Map<string, Entry>;
};
const entries = (runtime.nerdoSpotify ??= new Map<string, Entry>());
const host = new URL(origin).host;
const timers = (runtime.spotifyTimers ??= new Map<string, NodeJS.Timeout>());
function store(key: string, value: Entry) {
  disconnect(key);
  entries.set(key, value);
  const timer = setTimeout(
    () => {
      if (entries.get(key) === value) disconnect(key);
    },
    Math.max(0, value.until - Date.now()),
  );
  timers.set(key, timer.unref());
}
export function localClient(headers: Headers) {
  if (
    process.env.NODE_ENV !== "development" ||
    headers.get("host") !== host ||
    headers.has("authorization") ||
    headers.has("forwarded") ||
    ![null, host].includes(headers.get("x-forwarded-host")) ||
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
  for (const [id, v] of entries) if (v.until <= Date.now()) disconnect(id);
  return entries.get(key);
}
export function connectedUntil(key: string) {
  const v = current(key);
  return v && "token" in v ? v.until : undefined;
}
export async function start(key: string, client: string) {
  const { url, state, verifier } = await authorize(client);
  current(key);
  if (entries.size >= 128 && !entries.has(key)) throw new Error("Busy");
  store(key, { state, verifier, until: Date.now() + 600000 });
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
    store(key, grant);
    return true;
  } finally {
    if (entries.get(key) === pending) disconnect(key);
  }
}
export function disconnect(key: string) {
  clearTimeout(timers.get(key));
  timers.delete(key);
  entries.delete(key);
}
export async function listenHistory(key: string) {
  const v = current(key);
  if (!v || !("token" in v)) return null;
  const tracks = await recent(v.token);
  if (current(key) !== v) return null;
  if (!tracks) disconnect(key);
  return tracks;
}
export { origin };
