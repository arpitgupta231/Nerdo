import { endpoint, ApiError } from "@/lib/api/http";
export const GET = endpoint(async () => {
  throw new ApiError(
    410,
    "legacy_catalogue",
    "Music search now uses iTunes. Existing MusicBrainz links remain available.",
  );
});
