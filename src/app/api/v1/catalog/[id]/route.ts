import { endpoint } from "@/lib/api/http";
import { catalogDetail } from "@/modules/catalog";
export function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return endpoint(async () => catalogDetail((await params).id))(request);
}
