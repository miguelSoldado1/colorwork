import type { LevelDescription } from "@/levels/describe-level";

export function findNextArtwork(levels: readonly LevelDescription[], currentId: string) {
  const catalog = levels.filter((level) => level.source === "catalog");
  const currentIndex = catalog.findIndex((level) => level.puzzle.id === currentId);
  if (currentIndex === -1) {
    return;
  }

  return catalog.slice(currentIndex + 1).find((level) => !level.finished);
}
