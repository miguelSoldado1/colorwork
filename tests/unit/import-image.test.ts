import { describe, expect, it, vi } from "vitest";
import { DEFAULT_IMAGE_CROP } from "../../src/image-import/image-crop";
import {
  createImportedPuzzleId,
  DEFAULT_IMPORT_CELL_COUNT,
  getCropCellSize,
  getDefaultGridSize,
  getImportName,
  getLargestGridSize,
  getMaximumImportGridSide,
  getRecommendedGridSize,
  type ImageImportSource,
  isSourceImageSizeSupported,
  isSupportedImageFile,
  MAX_SOURCE_PIXEL_COUNT,
  planImportCrop,
} from "../../src/image-import/import-image";

describe("getRecommendedGridSize", () => {
  it("uses the full cell budget while preserving the source aspect ratio", () => {
    expect(getRecommendedGridSize(1000, 250)).toEqual({ height: 128, width: 512 });
    expect(getRecommendedGridSize(1000, 500)).toEqual({ height: 181, width: 362 });
    expect(getRecommendedGridSize(1000, 1000)).toEqual({ height: 256, width: 256 });
  });

  it("fits a smaller cell budget when one is given", () => {
    expect(getRecommendedGridSize(1000, 1000, DEFAULT_IMPORT_CELL_COUNT)).toEqual({ height: 100, width: 100 });
    expect(getRecommendedGridSize(1600, 900, DEFAULT_IMPORT_CELL_COUNT)).toEqual({ height: 75, width: 133 });
    expect(getRecommendedGridSize(64, 32, DEFAULT_IMPORT_CELL_COUNT)).toEqual({ height: 32, width: 64 });
  });

  it("keeps both dimensions usable for extremely wide or tall images", () => {
    expect(getRecommendedGridSize(10_000, 1)).toEqual({ height: 1, width: 512 });
    expect(getRecommendedGridSize(1, 10_000)).toEqual({ height: 512, width: 1 });
  });
});

describe("getLargestGridSize", () => {
  it("scales to the largest grid that keeps the aspect ratio", () => {
    expect(getLargestGridSize(1600, 900)).toEqual({ height: 192, width: 341 });
    expect(getLargestGridSize(64, 64)).toEqual({ height: 256, width: 256 });
    expect(getLargestGridSize(10_000, 1)).toEqual({ height: 1, width: 512 });
  });
});

describe("planImportCrop", () => {
  it("keeps cell density when the crop changes shape", () => {
    const source = { colorCount: 1000, height: 500, pixelScale: 1, width: 1000 } as ImageImportSource;
    expect(planImportCrop({ aspect: { height: 1, width: 1 }, cellSize: 5, crop: DEFAULT_IMAGE_CROP, source })).toEqual({
      grid: { height: 100, width: 100 },
      rect: { height: 500, width: 500, x: 250, y: 0 },
    });
  });

  it("keeps the grid inside the import limits", () => {
    const source = { colorCount: 1000, height: 4000, pixelScale: 1, width: 4000 } as ImageImportSource;
    const { grid } = planImportCrop({ aspect: { height: 1, width: 1 }, cellSize: 1, crop: DEFAULT_IMAGE_CROP, source });
    expect(grid).toEqual({ height: 256, width: 256 });
  });

  it("lands pixel art crops on whole art pixels", () => {
    const source = { colorCount: 8, height: 192, pixelScale: 4, width: 256 } as ImageImportSource;
    const { grid, rect } = planImportCrop({
      aspect: { height: 3, width: 4 },
      cellSize: 4,
      crop: { centerX: 0.43, centerY: 0.61, zoom: 1.7 },
      source,
    });

    expect(rect.width).toBe(grid.width * 4);
    expect(rect.height).toBe(grid.height * 4);
    expect(rect.x % 4).toBe(0);
    expect(rect.y % 4).toBe(0);
  });

  it("keeps every row when pixel art is cropped to its original shape", () => {
    const source = { colorCount: 8, height: 91, pixelScale: 1, width: 100 } as ImageImportSource;
    const { grid } = planImportCrop({
      aspect: { height: 91, width: 100 },
      cellSize: 1,
      crop: DEFAULT_IMAGE_CROP,
      source,
    });

    expect(grid).toEqual({ height: 91, width: 100 });
  });

  it("keeps the current grid when pixel art cells cannot cover whole art pixels", () => {
    const source = { colorCount: 8, height: 101, pixelScale: 1, width: 300 } as ImageImportSource;
    const cellSize = getCropCellSize({ crop: DEFAULT_IMAGE_CROP, grid: { height: 58, width: 172 }, source });
    const { grid, rect } = planImportCrop({
      aspect: { height: 101, width: 300 },
      cellSize,
      crop: DEFAULT_IMAGE_CROP,
      source,
    });

    expect(grid).toEqual({ height: 58, width: 172 });
    expect(rect.width).toBeGreaterThan(299);
  });
});

describe("getMaximumImportGridSide", () => {
  it("spends the remaining cell budget on an independently edited side", () => {
    expect(getMaximumImportGridSide(128)).toBe(512);
    expect(getMaximumImportGridSide(256)).toBe(256);
    expect(getMaximumImportGridSide(512)).toBe(128);
  });
});

describe("getImportName", () => {
  it("turns a file name into a readable puzzle name", () => {
    expect(getImportName("napoleon-dynamite_279099.png")).toBe("Napoleon Dynamite 279099");
  });

  it("falls back when the file name has no usable stem", () => {
    expect(getImportName(".png")).toBe("Custom puzzle");
  });

  it("constrains a filename-derived default to the puzzle name limit", () => {
    expect(getImportName(`${"a".repeat(80)}.png`)).toBe(`A${"a".repeat(59)}`);
  });
});

describe("createImportedPuzzleId", () => {
  it("builds a URL-safe id from the name and keeps it unique by time", () => {
    vi.spyOn(Date, "now").mockReturnValue(1_234_567_890);

    expect(createImportedPuzzleId("  João's Café da Manhã!  ")).toBe("joao-s-cafe-da-manha-kf12oi");

    vi.restoreAllMocks();
  });
});

describe("import guardrails", () => {
  it("accepts supported image types and extension-only browser file types", () => {
    expect(isSupportedImageFile({ name: "portrait.png", type: "image/png" })).toBe(true);
    expect(isSupportedImageFile({ name: "portrait.jpg", type: "" })).toBe(true);
    expect(isSupportedImageFile({ name: "portrait.webp", type: "application/octet-stream" })).toBe(true);
  });

  it("rejects unsupported or misleading image files", () => {
    expect(isSupportedImageFile({ name: "portrait.gif", type: "image/gif" })).toBe(false);
    expect(isSupportedImageFile({ name: "portrait.png", type: "image/svg+xml" })).toBe(false);
  });

  it("limits decoded source dimensions before raster processing", () => {
    expect(isSourceImageSizeSupported(5000, 5000)).toBe(true);
    expect(isSourceImageSizeSupported(5001, 5000)).toBe(false);
    expect(isSourceImageSizeSupported(0, 1)).toBe(false);
    expect(isSourceImageSizeSupported(1, MAX_SOURCE_PIXEL_COUNT + 1)).toBe(false);
  });
});

describe("getDefaultGridSize", () => {
  const cellBudget = DEFAULT_IMPORT_CELL_COUNT;

  it("opens upscaled pixel art at its own resolution when it fits the budget", () => {
    const measurement = { colorCount: 5, height: 192, pixelScale: 8, width: 192 };

    expect(getDefaultGridSize({ cellBudget, measurement })).toEqual({ height: 24, width: 24 });
  });

  it("halves large pixel art to whole art pixels instead of an uneven fit", () => {
    const measurement = { colorCount: 16, height: 1024, pixelScale: 4, width: 1024 };

    expect(getDefaultGridSize({ cellBudget, measurement })).toEqual({ height: 128, width: 128 });
  });

  it("keeps the budget fit for photos and for art without a nearby whole fraction", () => {
    const photo = { colorCount: Number.POSITIVE_INFINITY, height: 1600, pixelScale: 1, width: 900 };
    const primeArt = { colorCount: 12, height: 251, pixelScale: 1, width: 257 };

    expect(getDefaultGridSize({ cellBudget, measurement: photo })).toEqual({ height: 133, width: 75 });
    expect(getDefaultGridSize({ cellBudget, measurement: primeArt })).toEqual({ height: 98, width: 101 });
  });
});
