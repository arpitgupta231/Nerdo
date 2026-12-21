import { body, endpoint } from "@/lib/api/http";
import { authenticate } from "@/modules/auth";
import { credentials } from "@/modules/validation";

export const POST = endpoint(async (request) =>
  authenticate("login", await body(request, credentials)),
);
