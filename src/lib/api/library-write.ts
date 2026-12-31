import { revalidatePath } from "next/cache";

// Wait for the member transaction to commit before refreshing any readers.
export async function afterLibraryWrite<T>(operation: Promise<T>) {
  const result = await operation;
  for (const path of ["/library", "/taste", "/profile", "/feed"])
    revalidatePath(path);
  return result;
}
