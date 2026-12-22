import { endpoint } from "@/lib/api/http";
import { listCatalog } from "@/modules/catalog";
export const GET = endpoint((request) =>
  listCatalog(new URL(request.url).searchParams),
);
