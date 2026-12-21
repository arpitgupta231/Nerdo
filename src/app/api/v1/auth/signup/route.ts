import { body, endpoint } from "@/lib/api/http";
import { authenticate } from "@/modules/auth";
import { registration } from "@/modules/validation";

export const POST = endpoint(async (request) =>
  authenticate("signup", await body(request, registration)),
);
