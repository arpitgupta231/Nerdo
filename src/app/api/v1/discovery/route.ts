import { ApiError, body, endpoint } from "@/lib/api/http";
import { discoveryCommand } from "@/modules/discovery-contract";
import { discoveryFor, saveDiscovery } from "@/modules/discovery-repository";
import { requireMember } from "@/modules/viewer";

async function member(request: Request) {
  const viewer = await requireMember(request);
  if (new URL(request.url).search)
    throw new ApiError(400, "invalid_request", "Unexpected query.");
  return viewer.id;
}

export const GET = endpoint(async (request) =>
  discoveryFor(await member(request)),
);
export const POST = endpoint(async (request) => {
  const me = await member(request);
  return saveDiscovery(me, await body(request, discoveryCommand));
});
