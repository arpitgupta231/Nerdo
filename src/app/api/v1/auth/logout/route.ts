import { endpoint } from "@/lib/api/http";
import { logout } from "@/modules/auth";

export const POST = endpoint(logout);
