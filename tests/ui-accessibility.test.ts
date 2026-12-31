import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { Library } from "@/components/culture/library";
import Spotify from "@/app/spotify/page";

vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn(), replace: vi.fn() }),
}));
vi.mock("@/modules/spotify", () => ({ localClient: () => undefined }));
vi.mock("@/components/culture/remote", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/components/culture/remote")>()),
  Remote: ({
    children,
  }: {
    children: (value: {
      collections: { id: string; name: string }[];
    }) => ReactNode;
  }) =>
    children({
      collections: [
        { id: "a", name: "Classics" },
        { id: "b", name: "Documentaries" },
      ],
    }),
}));

it("distinguishes collection controls and keeps the status outside the refreshed form", () => {
  const html = renderToStaticMarkup(
    createElement(Library, { view: "collections", page: 1, collectionId: "" }),
  );
  expect(html).toMatch(/role="status"[^>]*><\/p><fieldset/);
  for (const name of ["Classics", "Documentaries"]) {
    expect(html).toContain('aria-label="New name for ' + name + '"');
    for (const action of ["Manage", "Rename", "Delete"])
      expect(html).toContain(
        action + '<span class="sr-only"> ' + name + "</span>",
      );
  }
});
it("uses a named section inside the layout's main for disabled Spotify", async () => {
  const html = renderToStaticMarkup(
    await Spotify({ searchParams: Promise.resolve({}) }),
  );
  expect(html).toContain("Spotify is disabled");
  expect(html).not.toContain("<main");
  expect(html).toContain('aria-labelledby="spotify-heading"');
  expect(html).toContain('id="spotify-heading"');
});
