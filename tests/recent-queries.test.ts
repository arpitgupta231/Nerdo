import { afterEach, expect, it, vi } from "vitest";
import { recentQueries, historyFor } from "@/components/culture/recent-queries";
function memory() {
  const entries = new Map<string, string>();
  return {
    getItem: (key: string) => entries.get(key) ?? null,
    setItem: (key: string, value: string) => entries.set(key, value),
    removeItem: (key: string) => entries.delete(key),
  };
}
afterEach(() => {
  vi.unstubAllGlobals();
});
it("keeps only the newest seven distinct submitted queries", () => {
  vi.stubGlobal("localStorage", memory());
  const history = historyFor("user:a");
  for (const q of [
    "Old",
    "One",
    "Two",
    "Three",
    "Four",
    "Five",
    "Six",
    "Seven",
    "  TWO  ",
    " ",
  ])
    history.remember(q);
  expect(historyFor("user:a").read()).toEqual([
    "TWO",
    "Seven",
    "Six",
    "Five",
    "Four",
    "Three",
    "One",
  ]);
});
it("separates members from guests and supports removal and clearing", () => {
  vi.stubGlobal("localStorage", memory());
  vi.stubGlobal("sessionStorage", memory());
  const a = historyFor("user:a"),
    b = historyFor("user:b"),
    guest = historyFor("guest");
  a.remember("Solaris");
  a.remember("Alice");
  b.remember("Moon");
  guest.remember("Heat");
  a.save(a.read().slice(1));
  expect(a.read()).toEqual(["Solaris"]);
  a.save([]);
  expect(a.read()).toEqual([]);
  expect(b.read()).toEqual(["Moon"]);
  expect(guest.read()).toEqual(["Heat"]);
});
it("ignores malformed or out-of-range items and handles unavailable storage", () => {
  expect(recentQueries([1, null, "", "a".repeat(121), " X "])).toEqual(["X"]);
  expect(recentQueries({})).toEqual([]);
  vi.stubGlobal("localStorage", {
    getItem: () => "{",
    setItem: () => {
      throw Error("disabled");
    },
  });
  const h = historyFor("user:a");
  expect(h.read()).toEqual([]);
  expect(() => h.remember("film")).not.toThrow();
});
