import { describe, expect, it } from "vitest";
import {
  clonePuzzleProgress,
  countTargetPixelsByColor,
  createProgressSummary,
  createPuzzleProgress,
  UNPAINTED_PIXEL,
} from "@/coloring/progress";
import type { PuzzleDefinition } from "@/coloring/types";

const smallPuzzle = {
  height: 2,
  id: "small-puzzle",
  name: "Small puzzle",
  palette: ["#111111", "#777777", "#eeeeee"],
  targetPixels: new Uint8Array([0, 1, 1, 2, 0, 1]),
  width: 3,
} satisfies PuzzleDefinition;

describe("createPuzzleProgress", () => {
  it("creates unpainted progress matching the puzzle dimensions and palette", () => {
    const progress = createPuzzleProgress(smallPuzzle);

    expect(progress.paintedCount).toBe(0);
    expect(progress.paintedByColor).toEqual(new Uint32Array([0, 0, 0]));
    expect(progress.paintedPixels).toEqual(
      new Uint8Array([
        UNPAINTED_PIXEL,
        UNPAINTED_PIXEL,
        UNPAINTED_PIXEL,
        UNPAINTED_PIXEL,
        UNPAINTED_PIXEL,
        UNPAINTED_PIXEL,
      ])
    );
  });
});

describe("clonePuzzleProgress", () => {
  it("preserves progress in independent mutable buffers", () => {
    const progress = createPuzzleProgress(smallPuzzle);
    progress.attempt = 2;
    progress.paintedPixels[1] = 1;
    progress.paintedByColor[1] = 1;
    progress.paintedCount = 1;

    const clone = clonePuzzleProgress(progress);
    progress.paintedPixels[1] = UNPAINTED_PIXEL;
    progress.paintedByColor[1] = 0;

    expect(clone).toEqual({
      attempt: 2,
      paintedByColor: new Uint32Array([0, 1, 0]),
      paintedCount: 1,
      paintedPixels: new Uint8Array([
        UNPAINTED_PIXEL,
        1,
        UNPAINTED_PIXEL,
        UNPAINTED_PIXEL,
        UNPAINTED_PIXEL,
        UNPAINTED_PIXEL,
      ]),
    });
  });
});

describe("countTargetPixelsByColor", () => {
  it("retains zero totals for palette colors that are not used", () => {
    const puzzleWithUnusedColors = {
      ...smallPuzzle,
      palette: ["#111111", "#777777", "#eeeeee", "#ffffff"],
    };

    expect(countTargetPixelsByColor(puzzleWithUnusedColors)).toEqual(new Uint32Array([2, 3, 1, 0]));
  });
});

describe("createProgressSummary", () => {
  it("returns the current progress as small serializable arrays", () => {
    const progress = createPuzzleProgress(smallPuzzle);
    progress.paintedByColor[1] = 2;
    progress.paintedCount = 2;

    expect(createProgressSummary(smallPuzzle, progress)).toEqual({
      paintedByColor: [0, 2, 0],
      paintedCount: 2,
      totalByColor: [2, 3, 1],
      totalPixels: 6,
    });
  });
});
