import { describe, expect, it } from "vitest";
import { createPuzzleProgress } from "@/coloring/progress";
import { describeLevel } from "@/levels/describe-level";
import { LEVELS } from "@/levels/level-catalog";
import type { PuzzleDefinition } from "@/coloring/types";

function puzzleOf(width: number, targetPixels: number[]): PuzzleDefinition {
  const paletteSize = Math.max(...targetPixels) + 1;

  return {
    height: targetPixels.length / width,
    id: "test-puzzle",
    name: "Test puzzle",
    palette: Array.from({ length: paletteSize }, (_, index) => `#00000${index}`),
    targetPixels: new Uint8Array(targetPixels),
    width,
  };
}

describe("level catalog", () => {
  it("holds artwork with unique ids and square pixel data", () => {
    const ids = LEVELS.map((puzzle) => puzzle.id);

    expect(LEVELS.length).toBeGreaterThan(0);
    expect(new Set(ids).size).toBe(ids.length);
    for (const puzzle of LEVELS) {
      if (puzzle.artist) {
        expect(puzzle.artist.name.trim()).toBeTruthy();
      }
      expect(puzzle.targetPixels).toHaveLength(puzzle.width * puzzle.height);
      expect(puzzle.palette.length).toBeGreaterThan(0);
    }
  });

  it("keeps every target color inside the artwork palette", () => {
    for (const puzzle of LEVELS) {
      for (const colorIndex of puzzle.targetPixels) {
        expect(colorIndex).toBeLessThan(puzzle.palette.length);
      }
    }
  });
});

describe("describeLevel", () => {
  it("reads as untouched when no progress is supplied", () => {
    const puzzle = puzzleOf(2, [0, 1, 2, 3]);
    const description = describeLevel(puzzle, undefined, "catalog");

    expect(description.paintedCount).toBe(0);
    expect(description.percent).toBe(0);
    expect(description.completedColors).toBe(0);
    expect(description.started).toBe(false);
    expect(description.finished).toBe(false);
  });

  it("describes partial progress using counts and completed colors", () => {
    const puzzle = puzzleOf(2, [0, 1, 0, 1]);
    const progress = createPuzzleProgress(puzzle);
    progress.paintedPixels[0] = 0;
    progress.paintedPixels[1] = 1;
    progress.paintedPixels[3] = 1;
    progress.paintedByColor[0] = 1;
    progress.paintedByColor[1] = 2;
    progress.paintedCount = 3;

    expect(describeLevel(puzzle, progress, "catalog")).toMatchObject({
      completedColors: 1,
      finished: false,
      finishedColors: [false, true],
      paintedCount: 3,
      percent: 75,
      started: true,
    });
  });

  it("finishes only when every pixel is painted, even when the percent rounds to 100", () => {
    const puzzle = puzzleOf(20, new Array(400).fill(0));
    const progress = createPuzzleProgress(puzzle);
    progress.paintedByColor[0] = 399;
    progress.paintedCount = 399;

    expect(describeLevel(puzzle, progress, "catalog")).toMatchObject({
      completedColors: 0,
      finished: false,
      percent: 100,
    });

    progress.paintedByColor[0] = 400;
    progress.paintedCount = 400;

    expect(describeLevel(puzzle, progress, "catalog")).toMatchObject({
      completedColors: 1,
      finished: true,
      percent: 100,
    });
  });
});
