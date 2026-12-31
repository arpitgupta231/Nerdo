import { body, endpoint, noQuery } from "@/lib/api/http";
import { discoveryCommand } from "@/modules/discovery-contract";
import { discoveryFor, saveDiscovery } from "@/modules/discovery-repository";
import { requireMember } from "@/modules/viewer";

async function member(request: Request) {
  const viewer = await requireMember(request);
  noQuery(request);
  return viewer.id;
}

export const GET = endpoint(async (request) =>
  discoveryFor(await member(request)),
);
export const POST = endpoint(async (request) => {
  const me = await member(request);
  return saveDiscovery(me, await body(request, discoveryCommand));
});
