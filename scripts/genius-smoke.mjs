// Temporary, build-only diagnostic. No public endpoint or retained response.
if (
  process.env.VERCEL_ENV === "preview" &&
  process.env.VERCEL_GIT_COMMIT_REF === "experiment/itunes-discover-trends"
) {
  const start = performance.now();
  let status = "token_unavailable";
  let identityMatch = false;
  try {
    const token = process.env.GENIUS_ACCESS_TOKEN;
    if (token && /^[!-~]{16,2048}$/.test(token)) {
      status = "network_error";
      // Fixed sample: Justin Bieber, Genius numeric artist ID 357 (P6351).
      const response = await fetch("https://api.genius.com/artists/357", {
        headers: {
          Authorization: "Bearer " + token,
          Accept: "application/json",
        },
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(6000),
      });
      status = response.status;
      if (response.ok) {
        const body = await response.json();
        identityMatch =
          body?.meta?.status === 200 && body?.response?.artist?.id === 357;
      } else {
        await response.body?.cancel();
      }
    }
  } catch {
    // No error objects, headers, response body, or token may appear in logs.
  }
  console.info(
    JSON.stringify({
      event: "genius_api_diagnostic",
      status,
      elapsedMs: Math.round(performance.now() - start),
      identityMatch,
    }),
  );
}
