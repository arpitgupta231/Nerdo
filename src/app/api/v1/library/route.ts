import { afterLibraryWrite } from "@/lib/api/library-write";
import { body, endpoint } from "@/lib/api/http";
import { readLibrary, updateEntry } from "@/modules/library";
import { libraryQuery, entryPatch } from "@/modules/library-validation";
export const GET = endpoint((request) =>
  readLibrary(request, libraryQuery(request)),
);
export const PATCH = endpoint(async (request) =>
  afterLibraryWrite(updateEntry(request, await body(request, entryPatch))),
);
