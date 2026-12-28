import { expect, it } from "vitest";
import { runInNewContext } from "node:vm";
import { initialTheme, preferenceKey, readTheme } from "@/lib/theme";

it.each(["light", "dark", "system", "invalid", null])(
  "uses the same preference before and after hydration for %s",
  (value) => {
    const dataset: { theme?: string } = {};
    runInNewContext(initialTheme, {
      document: { documentElement: { dataset } },
      localStorage: {
        getItem: (key: string) => (key === preferenceKey ? value : null),
      },
    });
    expect(dataset.theme ?? "system").toBe(readTheme(value));
    expect(dataset.theme).toBe(
      value === "light" || value === "dark" ? value : undefined,
    );
  },
);
it("leaves system colors in control if local storage is unavailable", () => {
  const dataset = {};
  runInNewContext(initialTheme, {
    document: { documentElement: { dataset } },
    localStorage: {
      getItem() {
        throw Error("unavailable");
      },
    },
  });
  expect(dataset).toEqual({});
});
