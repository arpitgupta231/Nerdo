import { body, endpoint } from "@/lib/api/http";
import {
  createCollection,
  editCollection,
  removeCollection,
  setMembership,
} from "@/modules/library";
import {
  byId,
  newCollection,
  renameCollection,
  membership,
} from "@/modules/library-validation";
export const POST = endpoint(async (request) =>
  createCollection(request, await body(request, newCollection)),
);
export const PATCH = endpoint(async (request) =>
  editCollection(request, await body(request, renameCollection)),
);
export const DELETE = endpoint(async (request) =>
  removeCollection(request, await body(request, byId)),
);
export const PUT = endpoint(async (request) =>
  setMembership(request, await body(request, membership)),
);
