import { expect, it } from "vitest";
import { findNextArtwork } from "@/levels/next-artwork";
import type { LevelDescription } from "@/levels/describe-level";

function level(id: string, source: LevelDescription["source"], finished = false) {
  return { finished, puzzle: { id }, source } as LevelDescription;
}

const levels = [
  level("a", "catalog"),
  level("b", "catalog", true),
  level("c", "catalog"),
  level("d", "catalog", true),
  level("photo", "imported"),
];

it("skips finished catalog artwork after the current one", () => {
  expect(findNextArtwork(levels, "a")?.puzzle.id).toBe("c");
});

it("does not wrap to the start of the catalog", () => {
  expect(findNextArtwork(levels, "c")).toBeUndefined();
});

it("offers nothing for imported artwork", () => {
  expect(findNextArtwork(levels, "photo")).toBeUndefined();
});
