import { z } from "zod";
import { ApiError, endpoint } from "@/lib/api/http";
import { readRevisions } from "@/modules/library";
const query = z.strictObject({
  id: z.uuid(),
  page: z
    .string()
    .regex(/^[1-9]\d{0,5}$/)
    .default("1")
    .transform(Number),
});
export const GET = endpoint(async (request) => {
  const params = new URL(request.url).searchParams;
  const parsed = query.safeParse(Object.fromEntries(params));
  if (!parsed.success || new Set(params.keys()).size !== params.size)
    throw new ApiError(
      400,
      "invalid_request",
      "Choose one title and a valid page.",
    );
  return readRevisions(request, parsed.data.id, parsed.data.page);
});
