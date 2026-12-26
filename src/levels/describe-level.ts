import { countTargetPixelsByColor } from "@/coloring/progress";
import type { PuzzleDefinition, PuzzleProgress } from "@/coloring/types";

export type LevelSource = "catalog" | "imported";

const NEW_ARTWORK_DURATION = 7 * 24 * 60 * 60 * 1000;

export type LevelDescription = ReturnType<typeof describeLevel>;

export function describeLevel(puzzle: PuzzleDefinition, progress: PuzzleProgress | undefined, source: LevelSource) {
  const totalByColor = countTargetPixelsByColor(puzzle);
  const paintedCount = progress?.paintedCount ?? 0;
  const finishedColors = totalByColor.filter((total, colorIndex) => {
    const painted = progress?.paintedByColor[colorIndex] ?? 0;
    return total > 0 && painted >= total;
  });
  const totalPixels = puzzle.width * puzzle.height;
  const started = paintedCount > 0;
  const recentlyAdded = puzzle.addedOn !== undefined && Date.now() - Date.parse(puzzle.addedOn) < NEW_ARTWORK_DURATION;

  return {
    completedColors: finishedColors.length,
    finished: paintedCount >= totalPixels,
    isNew: recentlyAdded && !started,
    paintedCount,
    percent: Math.round((paintedCount / totalPixels) * 100),
    puzzle,
    source,
    started,
    totalPixels,
  };
}
