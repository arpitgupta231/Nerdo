import { body, endpoint } from "@/lib/api/http";
import { addLog, removeLog } from "@/modules/library";
import { byId, logEntry } from "@/modules/library-validation";
export const POST = endpoint(async (request) =>
  addLog(request, await body(request, logEntry)),
);
export const DELETE = endpoint(async (request) =>
  removeLog(request, await body(request, byId)),
);
