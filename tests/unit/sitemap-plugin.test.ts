import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { LEVELS } from "@/levels/level-catalog";
import { readSitemapPuzzles, renderSitemapXml } from "../../scripts/vite/sitemap-plugin";

const projectRoot = resolve(import.meta.dirname, "../..");

describe("readSitemapPuzzles", () => {
  it("discovers built-in puzzles in catalog order", () => {
    const puzzles = readSitemapPuzzles(projectRoot);

    expect(puzzles.map(({ id, name }) => ({ id, name }))).toEqual(LEVELS.map(({ id, name }) => ({ id, name })));
  });
});

describe("renderSitemapXml", () => {
  it("renders absolute XML locations for the menu and every puzzle", () => {
    const xml = renderSitemapXml(
      [{ catalogOrder: 1, id: "test", name: "A <test> & puzzle", path: "/play/test" }],
      "https://example.com",
      { "/play/test": "2026-09-07" }
    );

    expect(xml).toContain('<?xml version="1.0" encoding="UTF-8"?>');
    expect(xml).toContain('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');
    expect(xml).toContain("<loc>https://example.com/</loc>");
    expect(xml).toContain("<loc>https://example.com/photo-to-pixel-art</loc>");
    expect(xml).toContain("<loc>https://example.com/achievements</loc>");
    expect(xml).toContain("<loc>https://example.com/privacy</loc>");
    expect(xml).toContain("<loc>https://example.com/play/test</loc>");
    expect(xml).toContain("<loc>https://example.com/play/test</loc>\n    <lastmod>2026-09-07</lastmod>");
    expect(xml).toContain("<loc>https://example.com/</loc>\n    <lastmod>2026-09-06</lastmod>");
  });

  it("dates puzzle pages by addedOn unless an override exists", () => {
    const xml = renderSitemapXml(
      [
        { addedOn: "2026-11-24", catalogOrder: 1, id: "added", name: "Added", path: "/play/added" },
        { addedOn: "2026-11-24", catalogOrder: 2, id: "updated", name: "Updated", path: "/play/updated" },
      ],
      "https://example.com",
      { "/play/updated": "2026-12-01" }
    );

    expect(xml).toContain("<loc>https://example.com/play/added</loc>\n    <lastmod>2026-11-24</lastmod>");
    expect(xml).toContain("<loc>https://example.com/play/updated</loc>\n    <lastmod>2026-12-01</lastmod>");
  });
});
