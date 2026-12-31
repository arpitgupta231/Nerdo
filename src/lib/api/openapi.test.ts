import SwaggerParser from "@apidevtools/swagger-parser";
import { expect, it } from "vitest";

it("validates the published OpenAPI contract", async () => {
  const spec = await SwaggerParser.validate("public/openapi.json");
  expect(Object.keys(spec.paths ?? {}).sort()).toEqual([
    "/auth/google",
    "/auth/login",
    "/auth/logout",
    "/auth/signup",
    "/catalog",
    "/catalog/{id}",
    "/communities",
    "/discovery",
    "/feed",
    "/library",
    "/library/album",
    "/library/collections",
    "/library/diary",
    "/me",
    "/me/avatar",
    "/music/catalog",
    "/music/itunes",
    "/notifications",
    "/people",
    "/profile-sharing",
    "/related-posts",
    "/taste",
  ]);
});
