import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import Privacy from "@/app/privacy/page";
import Credits from "@/app/credits/page";
import Terms from "@/app/terms/page";
import { SiteFooter } from "@/components/site-footer";
import { supportEmail, supportName } from "@/components/policy-shell";

vi.mock("next/navigation", () => ({ usePathname: () => "/" }));

it("provides visible contact, policies and credits without an account", () => {
  expect(supportEmail).toBe("supportnerdo@gmail.com");
  expect(supportName).toBe("Arpit Gupta");
  const privacy = renderToStaticMarkup(createElement(Privacy));
  const credits = renderToStaticMarkup(createElement(Credits));
  const terms = renderToStaticMarkup(createElement(Terms));
  const footer = renderToStaticMarkup(createElement(SiteFooter));
  expect(privacy).toContain("mailto:" + supportEmail);
  expect(privacy).toContain("deletion");
  expect(privacy).toContain("Only me");
  expect(terms).toContain("mailto:" + supportEmail);
  expect(terms).toContain("Community guidelines");
  for (const policy of [privacy, terms, credits]) {
    expect(policy).toContain(supportName);
    expect(policy).toContain("mailto:" + supportEmail);
  }
  expect(credits).toContain(
    "This product uses the TMDB API but is not endorsed or certified by TMDB.",
  );
  expect(credits).toContain("/tmdb.svg");
  expect(credits).toContain("MusicBrainz");
  expect(credits).toContain("Wikidata");
  for (const href of ["/privacy", "/terms", "/credits"])
    expect(footer).toContain('href="' + href + '"');
});
