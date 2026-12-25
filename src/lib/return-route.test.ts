import { expect, it } from "vitest";
import { destination, catalogBack, via } from "./return-route";
it.each([
  "//evil.test",
  "https://evil.test",
  "/\\evil",
  "/%2f%2fexample",
  "/catalog/../login",
  "/login",
  "/library?next=/login",
  "/profile",
  "/catalog\n",
  "/catalog/123456789012345678901234567890123456",
  ["/taste"],
])("rejects unsafe or ambiguous returns %j", (value) =>
  expect(destination(value)).toBeUndefined(),
);
it("preserves nested searches and limits the back link", () => {
  const from = "/catalog?kind=tv&q=A%26B&page=2";
  const title =
    "/catalog/3ce9f73e-5eb0-45dc-90d6-016a1aee2ffd?from=" +
    encodeURIComponent(from);
  expect(destination(title)).toBe(title);
  expect(catalogBack(from)).toBe(from);
  expect(catalogBack("/taste")).toBe("/catalog");
  expect(via("/login", "/taste")).toBe("/login?returnTo=%2Ftaste");
});
