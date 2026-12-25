import type { PuzzleDefinition, PuzzleProgress } from "./types";

export const UNPAINTED_PIXEL = 255;

export function createPuzzleProgress(puzzle: PuzzleDefinition) {
  const paintedPixels = new Uint8Array(puzzle.width * puzzle.height);
  paintedPixels.fill(UNPAINTED_PIXEL);

  return {
    attempt: 1,
    paintedByColor: new Uint32Array(puzzle.palette.length),
    paintedCount: 0,
    paintedPixels,
  };
}

export function createCompletedPuzzleProgress(puzzle: PuzzleDefinition) {
  return {
    attempt: 1,
    paintedByColor: countTargetPixelsByColor(puzzle),
    paintedCount: puzzle.width * puzzle.height,
    paintedPixels: puzzle.targetPixels.slice(),
  };
}

export function clonePuzzleProgress(progress: PuzzleProgress) {
  return {
    attempt: progress.attempt,
    paintedByColor: progress.paintedByColor.slice(),
    paintedCount: progress.paintedCount,
    paintedPixels: progress.paintedPixels.slice(),
  };
}

export function combinePuzzleProgress(progress: PuzzleProgress, stored: PuzzleProgress) {
  const combined = clonePuzzleProgress(stored);

  progress.paintedPixels.forEach((colorIndex, pixelIndex) => {
    if (colorIndex !== UNPAINTED_PIXEL && combined.paintedPixels[pixelIndex] === UNPAINTED_PIXEL) {
      combined.paintedPixels[pixelIndex] = colorIndex;
      combined.paintedByColor[colorIndex] += 1;
      combined.paintedCount += 1;
    }
  });
  return combined;
}

export function countPaintedCellBytes({ height, width }: PuzzleDefinition) {
  return Math.ceil((width * height) / 8);
}

export function countTargetPixelsByColor(puzzle: PuzzleDefinition) {
  const totals = new Uint32Array(puzzle.palette.length);

  for (const colorIndex of puzzle.targetPixels) {
    totals[colorIndex] += 1;
  }

  return totals;
}

export function createProgressSummary(
  puzzle: PuzzleDefinition,
  progress: PuzzleProgress,
  totalByColor = countTargetPixelsByColor(puzzle)
) {
  return {
    paintedByColor: Array.from(progress.paintedByColor),
    paintedCount: progress.paintedCount,
    totalByColor: Array.from(totalByColor),
    totalPixels: puzzle.width * puzzle.height,
  };
}
