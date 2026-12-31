import { z } from "zod";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly retryAfter?: number,
  ) {
    super(message);
  }
}

export function unauthorized() {
  return new ApiError(401, "unauthorized", "Sign in to continue.");
}

export function noQuery(request: Request) {
  if (new URL(request.url).search)
    throw new ApiError(400, "invalid_request", "Unexpected query.");
}

const invalid = () =>
  new ApiError(400, "invalid_request", "Check the request fields.");

export async function body<T>(
  request: Request,
  schema: z.ZodType<T>,
): Promise<T> {
  if (
    request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !==
    "application/json"
  ) {
    throw new ApiError(415, "unsupported_media_type", "Send application/json.");
  }
  const stream = request.body?.getReader();
  if (!stream) throw invalid();
  const bytes = new Uint8Array(16384);
  let size = 0;
  try {
    while (true) {
      const chunk = await stream.read();
      if (chunk.done) break;
      if (size + chunk.value.length > bytes.length) {
        await stream.cancel();
        throw new ApiError(413, "payload_too_large", "Request exceeds 16 KiB.");
      }
      bytes.set(chunk.value, size);
      size += chunk.value.length;
    }
    return schema.parse(
      JSON.parse(
        new TextDecoder("utf8", { fatal: true }).decode(
          bytes.subarray(0, size),
        ),
      ),
    );
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw invalid();
  }
}

export function endpoint<T>(handler: (request: Request) => Promise<T>) {
  return async (request: Request) => {
    const headers = new Headers({ "Cache-Control": "private, no-store" });
    try {
      if (request.method !== "GET") {
        const origin = request.headers.get("origin");
        // Next can construct request.url with the server's internal hostname.
        const target = new URL(request.url);
        const host = request.headers.get("host") ?? target.host;
        if (
          (origin && origin !== target.protocol + "//" + host) ||
          request.headers.get("sec-fetch-site") === "cross-site"
        ) {
          throw new ApiError(
            403,
            "forbidden",
            "Cross-origin writes are not allowed.",
          );
        }
      }
      return Response.json({ data: await handler(request) }, { headers });
    } catch (error) {
      if (!(error instanceof ApiError))
        console.error(
          "API request failed",
          request.method,
          new URL(request.url).pathname,
        );
      const { status, code, message } =
        error instanceof ApiError
          ? error
          : new ApiError(
              500,
              "internal_error",
              "Unable to complete the request.",
            );
      if (
        error instanceof ApiError &&
        (status === 429 || status === 503) &&
        typeof error.retryAfter === "number" &&
        Number.isInteger(error.retryAfter) &&
        error.retryAfter >= 1 &&
        error.retryAfter <= 86400
      )
        headers.set("Retry-After", String(error.retryAfter));
      return Response.json({ error: { code, message } }, { status, headers });
    }
  };
}
