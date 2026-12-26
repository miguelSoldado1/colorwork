import type { PuzzleDefinition } from "@/coloring/types";

export const MAX_IMPORT_CELL_COUNT = 65_536;
export const MAX_IMPORT_GRID_SIDE = 512;

export function isWithinImportLimits({ height, width }: Pick<PuzzleDefinition, "height" | "width">) {
  return Math.max(width, height) <= MAX_IMPORT_GRID_SIDE && width * height <= MAX_IMPORT_CELL_COUNT;
}

type PuzzlePixels = Pick<PuzzleDefinition, "height" | "palette" | "targetPixels" | "width">;

export function hasValidPixels({ height, palette, targetPixels, width }: PuzzlePixels) {
  return targetPixels.length === width * height && targetPixels.every((colorIndex) => colorIndex < palette.length);
}
