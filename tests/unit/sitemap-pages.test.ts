import { expect, it } from "vitest";
import { sitemapPages } from "../../scripts/vite/sitemap-pages";

it("dates artwork pages by addedOn and older artwork by the fixed baseline", () => {
  const pages = sitemapPages([{ addedOn: "2026-11-24", id: "new" }, { id: "old" }]);

  expect(pages).toContainEqual({ path: "/play/new", sitemap: { lastmod: "2026-11-24" } });
  expect(pages).toContainEqual({ path: "/play/old", sitemap: { lastmod: "2026-09-06" } });
});
