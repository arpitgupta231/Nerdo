import { expect, it, vi } from "vitest";
import Page from "@/app/catalog/[id]/page";
import { Pager } from "@/components/culture/title";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const lookupTitle = vi.hoisted(() => vi.fn());
vi.mock("@/modules/catalog-store", () => ({ lookupTitle }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("404");
  },
}));

it("returns not found before rendering malformed and unknown catalogue IDs", async () => {
  const page = (id: string) =>
    Page({
      searchParams: Promise.resolve({}),
      params: Promise.resolve({ id }),
    });
  await expect(page("bad")).rejects.toThrow("404");
  expect(lookupTitle).not.toHaveBeenCalled();
  const id = "4d49bf82-b584-4ad0-aff9-f38aa9b2f1c6";
  lookupTitle.mockResolvedValueOnce(null);
  await expect(page(id)).rejects.toThrow("404");
  expect(lookupTitle).toHaveBeenCalledWith(id);
});

it("offers a working return path instead of impossible page counts", () => {
  const markup = renderToStaticMarkup(
    createElement(Pager, {
      page: 2,
      pages: 1,
      href: (page) => "/catalog?q=Arrival&page=" + page,
    }),
  );
  expect(markup).not.toContain("2 of 1");
  expect(markup).toContain('href="/catalog?q=Arrival&amp;page=1"');
});
