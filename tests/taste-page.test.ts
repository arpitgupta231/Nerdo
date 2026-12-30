import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import Taste from "@/app/taste/page";
import { TasteSections } from "@/components/culture/taste-portrait";
import { discoveryPage } from "@/modules/discovery";
import { portraitFor } from "@/modules/taste-repository";
import { createElement, isValidElement, type ReactElement } from "react";

const viewer = {
  id: "10000000-0000-4000-8000-000000000001",
  email: "member@example.test",
  profile: {
    id: "10000000-0000-4000-8000-000000000001",
    username: "member",
    display_name: "Member",
    bio: "",
  },
};
vi.mock("@/modules/viewer", () => ({ getViewer: vi.fn(async () => viewer) }));
vi.mock("@/modules/discovery", () => ({ discoveryPage: vi.fn() }));
vi.mock("@/modules/taste-repository", () => ({ portraitFor: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({}) }));

it("links both Taste tabs even before the user has rated anything", () => {
  const html = renderToStaticMarkup(
    createElement(TasteSections, { active: "portrait" }),
  );
  expect(html).toContain('href="/taste"');
  expect(html).toContain('href="/taste?view=matching"');
  expect(html).toContain("Taste matching");
});
it("loads matching only on the matching tab, scoped to verified viewer", async () => {
  vi.mocked(discoveryPage).mockResolvedValueOnce({
    data: { participating: true, communities: [], genres: [], matches: [] },
    suggestions: ["Drama"],
  });
  const page = await Taste({
    searchParams: Promise.resolve({ view: "matching", member: "other" }),
  });
  const child = page.props.children as ReactElement<{ id: string }>;
  expect(isValidElement(child)).toBe(true);
  expect(child.props.id).toBe(viewer.id);
  const component = child.type as (props: {
    id: string;
  }) => Promise<ReactElement>;
  const html = renderToStaticMarkup(await component(child.props));
  expect(discoveryPage).toHaveBeenCalledWith(viewer.id);
  expect(portraitFor).not.toHaveBeenCalled();
  expect(html).toContain("Choose up to five genres");
  expect(html).toContain("Turn on matching");
  expect(html).toContain("From your private Taste · Drama");
});
