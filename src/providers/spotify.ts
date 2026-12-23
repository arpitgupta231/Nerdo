import "server-only";
import * as oauth from "oauth4webapi";
import { z } from "zod";
export const origin =
  process.env.APP_ORIGIN === "http://127.0.0.1:45733"
    ? process.env.APP_ORIGIN
    : "http://127.0.0.1:3000";
const redirect = origin + "/spotify/local";
const scope = "user-read-recently-played";
const server = {
  issuer: "https://accounts.spotify.com",
  token_endpoint: "https://accounts.spotify.com/api/token",
};
export async function authorize(client_id: string) {
  const state = oauth.generateRandomState(),
    verifier = oauth.generateRandomCodeVerifier();
  const url = new URL("https://accounts.spotify.com/authorize");
  url.search = new URLSearchParams({
    client_id,
    response_type: "code",
    redirect_uri: redirect,
    state,
    scope,
    code_challenge_method: "S256",
    code_challenge: await oauth.calculatePKCECodeChallenge(verifier),
  }).toString();
  return { url: url.href, state, verifier };
}
export async function exchange(
  client_id: string,
  params: URLSearchParams,
  state: string,
  verifier: string,
) {
  const client = { client_id };
  const checked = oauth.validateAuthResponse(server, client, params, state);
  const response = await oauth.authorizationCodeGrantRequest(
    server,
    client,
    oauth.None(),
    checked,
    redirect,
    verifier,
    { signal: AbortSignal.timeout(8000) },
  );
  const result = await oauth.processAuthorizationCodeResponse(
    server,
    client,
    response,
  );
  if (
    result.scope !== scope ||
    result.token_type !== "bearer" ||
    !result.expires_in
  )
    throw new Error("Invalid grant");
  return {
    token: result.access_token,
    until: Date.now() + Math.min(3600, result.expires_in) * 1000,
  };
}
const track = z.object({
  name: z.string(),
  artists: z.array(z.object({ name: z.string() })),
  id: z.string().regex(/^[a-zA-Z0-9]+$/),
});
export async function recent(token: string) {
  const response = await fetch(
    "https://api.spotify.com/v1/me/player/recently-played?limit=10",
    {
      headers: { Authorization: "Bearer " + token },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(8000),
    },
  );
  if (response.status === 401) return null;
  if (!response.ok) throw new Error("Unavailable");
  return z
    .object({ items: z.array(z.object({ track: track.nullable() })).max(10) })
    .parse(await response.json())
    .items.flatMap(({ track }) =>
      track
        ? [
            {
              name: track.name,
              artist: track.artists.map((a) => a.name).join(", "),
              id: track.id,
            },
          ]
        : [],
    );
}
