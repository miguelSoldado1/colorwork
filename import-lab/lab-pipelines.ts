import { resampleBlocks } from "@/coloring/image-resample";
import {
  createImageImportPreview,
  createIndexedPixelData,
  getDefaultGridSize,
  getRecommendedGridSize,
  measureImageSource,
} from "@/coloring/import-image";
import { oklabDistance, toOklab } from "@/coloring/oklab";
import { getCanvasContext, parseHexColor, readThemeColor } from "@/coloring/pixel-raster";
import type { PuzzleDefinition } from "@/coloring/types";

const MAX_SAMPLE_FACTOR = 16;

export interface LabSource {
  bitmap: ImageBitmap;
  group: "file" | "pixel-art";
  id: string;
  name: string;
  original?: PuzzleDefinition;
}

export interface LabSettings {
  cellBudget: number;
  nativeGrid: boolean;
  paletteSize: number;
}

export interface LabResult {
  colorError: number;
  matchesOriginal?: boolean;
  milliseconds: number;
  note: string;
  puzzle: PuzzleDefinition;
  regions: number;
  singleCells: number;
}

export const LAB_PIPELINES = ["Previous", "Importer"] as const;
export type LabPipeline = (typeof LAB_PIPELINES)[number];

export interface LabRun {
  colorCount: number;
  pixelScale: number;
  results: Record<LabPipeline, LabResult>;
}

interface GridSize {
  height: number;
  width: number;
}

export function runLabPipelines(source: LabSource, settings: LabSettings): LabRun {
  const measurement = measureImageSource(source.bitmap);
  const native = settings.nativeGrid && source.original;
  const nativeGrid = native ? { height: native.height, width: native.width } : undefined;
  const previousGrid =
    nativeGrid ?? getRecommendedGridSize(source.bitmap.width, source.bitmap.height, settings.cellBudget);
  const importerGrid = nativeGrid ?? getDefaultGridSize({ cellBudget: settings.cellBudget, measurement });

  const previousStart = performance.now();
  const previous = {
    ...createIndexedPixelData(renderNearest(source.bitmap, previousGrid), settings.paletteSize),
    ...previousGrid,
    id: "previous",
    name: source.name,
  };
  const previousTime = performance.now() - previousStart;

  const importerStart = performance.now();
  const importer = createImageImportPreview(
    {
      bitmap: source.bitmap,
      defaultGridSize: importerGrid,
      detectedColorCount: 0,
      fileName: source.name,
      height: source.bitmap.height,
      pixelScale: measurement.pixelScale,
      width: source.bitmap.width,
    },
    { ...importerGrid, name: source.name, paletteSize: settings.paletteSize }
  ).puzzle;
  const importerTime = performance.now() - importerStart;

  return {
    colorCount: measurement.colorCount,
    pixelScale: measurement.pixelScale,
    results: {
      Importer: describeResult({
        milliseconds: importerTime,
        puzzle: importer,
        reference: renderReference(source.bitmap, importerGrid),
        source,
      }),
      Previous: describeResult({
        milliseconds: previousTime,
        puzzle: previous,
        reference: renderReference(source.bitmap, previousGrid),
        source,
      }),
    },
  };
}

function renderNearest(bitmap: ImageBitmap, grid: GridSize) {
  return drawSample(bitmap, grid.width, grid.height);
}

function renderReference(bitmap: ImageBitmap, grid: GridSize) {
  const ratio = Math.max(bitmap.width / grid.width, bitmap.height / grid.height);
  const factor = Math.min(MAX_SAMPLE_FACTOR, Math.max(1, Math.round(ratio)));
  const width = grid.width * factor;
  const height = grid.height * factor;
  return resampleBlocks({ data: drawSample(bitmap, width, height), factor, height, mode: "average", width });
}

function drawSample(bitmap: ImageBitmap, width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = getCanvasContext(canvas, { willReadFrequently: true });
  context.fillStyle = readThemeColor(document.documentElement, "--color-canvas");
  context.fillRect(0, 0, width, height);
  context.imageSmoothingEnabled = false;
  context.drawImage(bitmap, 0, 0, width, height);
  return context.getImageData(0, 0, width, height).data;
}

interface ResultDescription {
  milliseconds: number;
  puzzle: PuzzleDefinition;
  reference: Uint8ClampedArray;
  source: LabSource;
}

function describeResult({ milliseconds, puzzle, reference, source }: ResultDescription): LabResult {
  return {
    colorError: measureColorError(puzzle, reference),
    matchesOriginal: source.original ? matchesPuzzle(puzzle, source.original) : undefined,
    milliseconds,
    note: `${puzzle.width}×${puzzle.height}`,
    puzzle,
    ...measureRegions(puzzle.targetPixels, puzzle.width, puzzle.height),
  };
}

export function measureRegions(pixels: Uint8Array, width: number, height: number) {
  const visited = new Uint8Array(pixels.length);
  const stack = new Int32Array(pixels.length);
  let regions = 0;
  let singleCells = 0;

  for (let start = 0; start < pixels.length; start += 1) {
    if (!visited[start]) {
      regions += 1;
      if (fillRegion({ height, pixels, stack, start, visited, width }) === 1) {
        singleCells += 1;
      }
    }
  }

  return { regions, singleCells };
}

interface RegionFill {
  height: number;
  pixels: Uint8Array;
  stack: Int32Array;
  start: number;
  visited: Uint8Array;
  width: number;
}

function fillRegion({ height, pixels, stack, start, visited, width }: RegionFill) {
  visited[start] = 1;
  stack[0] = start;
  let stackSize = 1;
  let size = 0;

  while (stackSize > 0) {
    stackSize -= 1;
    const index = stack[stackSize];
    size += 1;
    const x = index % width;
    const neighbors = [
      x > 0 ? index - 1 : -1,
      x < width - 1 ? index + 1 : -1,
      index >= width ? index - width : -1,
      index < width * (height - 1) ? index + width : -1,
    ];

    for (const neighbor of neighbors) {
      if (neighbor >= 0 && !visited[neighbor] && pixels[neighbor] === pixels[index]) {
        visited[neighbor] = 1;
        stack[stackSize] = neighbor;
        stackSize += 1;
      }
    }
  }

  return size;
}

function measureColorError(puzzle: PuzzleDefinition, reference: Uint8ClampedArray) {
  const palette = puzzle.palette.map((color) => {
    const [red, green, blue] = parseHexColor(color);
    return toOklab(red, green, blue);
  });
  let total = 0;

  for (let index = 0; index < puzzle.targetPixels.length; index += 1) {
    const offset = index * 4;
    const referenceLab = toOklab(reference[offset], reference[offset + 1], reference[offset + 2]);
    total += oklabDistance(palette[puzzle.targetPixels[index]], referenceLab);
  }

  return (total / puzzle.targetPixels.length) * 100;
}

function matchesPuzzle(puzzle: PuzzleDefinition, original: PuzzleDefinition) {
  if (puzzle.width !== original.width || puzzle.height !== original.height) {
    return false;
  }

  for (let index = 0; index < puzzle.targetPixels.length; index += 1) {
    const color = puzzle.palette[puzzle.targetPixels[index]].toLowerCase();
    if (color !== original.palette[original.targetPixels[index]].toLowerCase()) {
      return false;
    }
  }
  return true;
}
