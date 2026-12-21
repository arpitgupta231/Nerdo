import "server-only";
import { z } from "zod";
import { createTmdbClient } from "./client";

const configuration = z.object({
  images: z.object({ secure_base_url: z.url({ protocol: /^https$/ }) }),
});
// Only provider configuration crosses this boundary in Phase 1.
export async function readImageConfiguration(client = createTmdbClient()) {
  const result = await client.get("configuration", configuration);
  return { baseUrl: result.images.secure_base_url };
}
