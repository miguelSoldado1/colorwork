import type { CatalogLevel } from "./load-catalog.ts";

const BASELINE_DATE = "2026-09-06";

const PAGE_DATES: Readonly<Record<string, string>> = {
  // Update the homepage date by hand when the catalog changes.
  "/": "2026-12-12",
  "/achievements": BASELINE_DATE,
  "/photo-to-pixel-art": "2026-11-22",
  "/privacy": "2026-12-18",
};

export function sitemapPages(levels: readonly Pick<CatalogLevel, "addedOn" | "id">[]) {
  const levelDates = levels.map(
    ({ addedOn, id }) => [`/play/${encodeURIComponent(id)}`, addedOn ?? BASELINE_DATE] as const
  );
  const dates = { ...Object.fromEntries(levelDates), ...PAGE_DATES };

  return Object.entries(dates).map(([path, lastmod]) => ({ path, sitemap: { lastmod } }));
}
