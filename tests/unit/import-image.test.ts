import { describe, expect, it, vi } from "vitest";
import { DEFAULT_IMAGE_CROP } from "../../src/coloring/image-crop";
import {
  countPixelColors,
  createImportedPuzzleId,
  createIndexedPixelData,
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
  MAX_IMPORT_CELL_COUNT,
  MAX_IMPORT_GRID_SIDE,
  MAX_PALETTE_SIZE,
  MAX_SOURCE_PIXEL_COUNT,
  planImportCrop,
  suggestPaletteSize,
} from "../../src/coloring/import-image";
import { parseHexColor } from "../../src/coloring/pixel-raster";
import { LEVELS } from "../../src/levels/level-catalog";

const HEX_COLOR_PATTERN = /^#[\da-f]{6}$/;
const SKEWED_COLORS: ColorCount[] = [
  ["#215059", 2064],
  ["#c1a878", 549],
  ["#c6be9b", 542],
  ["#bf7443", 177],
  ["#c28a40", 148],
  ["#949a84", 108],
  ["#482f36", 90],
  ["#af4e3d", 86],
  ["#b95c33", 82],
  ["#8a8c7d", 70],
  ["#2e6b60", 64],
  ["#c69a54", 50],
  ["#aca68e", 34],
  ["#a3433a", 24],
  ["#4f8d76", 8],
];

type ColorCount = [color: string, count: number];

describe("getRecommendedGridSize", () => {
  it("preserves images already inside the grid limit", () => {
    expect(getRecommendedGridSize(64, 32)).toEqual({ height: 32, width: 64 });
  });

  it("uses the full cell budget while preserving the source aspect ratio", () => {
    expect(getRecommendedGridSize(1000, 250)).toEqual({ height: 128, width: 512 });
    expect(getRecommendedGridSize(1000, 500)).toEqual({ height: 181, width: 362 });
    expect(getRecommendedGridSize(1000, 1000)).toEqual({ height: 256, width: 256 });
  });

  it("keeps every recommendation inside both import limits", () => {
    for (const [width, height] of [
      [512, 256],
      [100, 400],
      [1000, 1000],
      [1000, 100],
    ]) {
      const size = getRecommendedGridSize(width, height);

      expect(size.width).toBeLessThanOrEqual(MAX_IMPORT_GRID_SIDE);
      expect(size.height).toBeLessThanOrEqual(MAX_IMPORT_GRID_SIDE);
      expect(size.width * size.height).toBeLessThanOrEqual(MAX_IMPORT_CELL_COUNT);
      expect(size.width / size.height).toBeCloseTo(width / height, 1);
    }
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
  it("uses the export id normalizer and keeps imported artwork ids unique", () => {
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

describe("countPixelColors", () => {
  it("counts unique RGB values using the same rules as palette generation", () => {
    const pixels = new Uint8ClampedArray([12, 34, 56, 0, 12, 34, 56, 128, 12, 34, 56, 255, 78, 90, 12, 255]);

    expect(countPixelColors(pixels)).toBe(2);
    expect(createIndexedPixelData(pixels, 10).palette).toHaveLength(2);
  });
});

describe("createIndexedPixelData", () => {
  it("preserves exact colors, orders them by use, and maps pixels in row-major order", () => {
    const pixels = createPixelData([
      ["#ff0000", 1],
      ["#0000ff", 1],
      ["#ff0000", 1],
      ["#ff0000", 1],
    ]);

    const result = createIndexedPixelData(pixels, 2);

    expect(result.palette).toEqual(["#ff0000", "#0000ff"]);
    expect(result.targetPixels).toEqual(new Uint8Array([0, 1, 0, 0]));
  });

  it("reduces colors to the requested palette size", () => {
    const pixels = createPixelData([
      ["#ff0000", 1],
      ["#0000ff", 1],
    ]);

    const result = createIndexedPixelData(pixels, 1);

    expect(result.palette).toEqual(["#8c53a2"]);
    expect(result.targetPixels).toEqual(new Uint8Array([0, 0]));
  });

  it.each(LEVELS.map((level) => [level.id, level]))("keeps %s pixel-for-pixel at its own palette size", (_, level) => {
    const data = new Uint8ClampedArray(level.targetPixels.length * 4);
    for (let index = 0; index < level.targetPixels.length; index += 1) {
      data.set(parseHexColor(level.palette[level.targetPixels[index]]), index * 4);
    }

    const result = createIndexedPixelData(data, level.palette.length);
    const colorAt = (palette: readonly string[], pixels: Uint8Array) =>
      Array.from(pixels, (paletteIndex) => palette[paletteIndex].toLowerCase());

    expect(colorAt(result.palette, result.targetPixels)).toEqual(colorAt(level.palette, level.targetPixels));
  });

  it("honors every palette size for the skewed real-world regression histogram", () => {
    for (let paletteSize = 1; paletteSize <= SKEWED_COLORS.length; paletteSize += 1) {
      expectColorContract(SKEWED_COLORS, paletteSize);
    }
  });

  it("does not invent colors when the requested palette is larger than the source palette", () => {
    expectColorContract(
      [
        ["#000000", 4],
        ["#ffffff", 4],
      ],
      32
    );
  });

  it("handles a single-color image without quantization", () => {
    expectColorContract([["#123456", 20]], 1);
    expectColorContract([["#123456", 20]], 32);
  });

  it("maintains palette and target-index invariants across generated color distributions", () => {
    for (const colorCount of [2, 3, 4, 7, 15, 32]) {
      for (const seed of [17, 977, 65_537, 1_048_583]) {
        const colors = createGeneratedColors(colorCount, colorCount * seed);
        const paletteSizes = new Set([
          1,
          Math.ceil(colorCount / 3),
          Math.ceil(colorCount / 2),
          colorCount - 1,
          colorCount,
        ]);

        for (const paletteSize of paletteSizes) {
          expectColorContract(colors, paletteSize);
        }
      }
    }
  });

  it("orders the palette by target-pixel count when near-identical clusters merge", () => {
    let seed = 456_973_873;
    const random = () => {
      seed = (seed * 16_807) % 2_147_483_647;
      return seed / 2_147_483_647;
    };
    const data = new Uint8ClampedArray(3000 * 4);
    for (let dataIndex = 0; dataIndex < data.length; dataIndex += 4) {
      const dark = random() < 0.5;
      for (let channel = 0; channel < 3; channel += 1) {
        data[dataIndex + channel] = dark ? Math.floor(random() * 2) : 250 + Math.floor(random() * 6);
      }
      data[dataIndex + 3] = 255;
    }

    const { palette, targetPixels } = createIndexedPixelData(data, 9);
    const counts = palette.map(() => 0);
    for (const paletteIndex of targetPixels) {
      counts[paletteIndex] += 1;
    }

    expect(counts).toEqual(counts.toSorted((left, right) => right - left));
  });

  it.each([0, -1, 1.5, 256])("rejects invalid palette size %s", (paletteSize) => {
    expect(() => createIndexedPixelData(createPixelData([["#123456", 1]]), paletteSize)).toThrow(RangeError);
  });

  it("rejects empty or incomplete RGBA pixel buffers", () => {
    expect(() => createIndexedPixelData(new Uint8ClampedArray(), 1)).toThrow(RangeError);
    expect(() => createIndexedPixelData(new Uint8ClampedArray([0, 0, 0]), 1)).toThrow(RangeError);
    expect(() => countPixelColors(new Uint8ClampedArray())).toThrow(RangeError);
  });
});

function expectColorContract(colors: ColorCount[], requestedPaletteSize: number) {
  const pixels = createPixelData(colors);
  const result = createIndexedPixelData(pixels, requestedPaletteSize);
  const expectedPaletteSize = Math.min(colors.length, requestedPaletteSize);

  expect(countPixelColors(pixels)).toBe(colors.length);
  expect(result.palette).toHaveLength(expectedPaletteSize);
  expect(new Set(result.palette)).toHaveLength(expectedPaletteSize);
  expect(result.palette.every((color) => HEX_COLOR_PATTERN.test(color))).toBe(true);
  expect(result.targetPixels).toHaveLength(pixels.length / 4);
  expect(result.targetPixels.every((colorIndex) => colorIndex < expectedPaletteSize)).toBe(true);
  expect(new Set(result.targetPixels)).toHaveLength(expectedPaletteSize);
}

function createGeneratedColors(colorCount: number, seed: number) {
  const colors: ColorCount[] = [];
  const usedColors = new Set<string>();
  let state = seed;

  while (colors.length < colorCount) {
    state = (state * 1_664_525 + 1_013_904_223) % 4_294_967_296;
    const color = `#${(state % 16_777_216).toString(16).padStart(6, "0")}`;
    if (!usedColors.has(color)) {
      usedColors.add(color);
      colors.push([color, (state % 23) + 1]);
    }
  }

  return colors;
}

function createPixelData(colors: ColorCount[]) {
  const pixelCount = colors.reduce((total, [, count]) => total + count, 0);
  const data = new Uint8ClampedArray(pixelCount * 4);
  let dataIndex = 0;

  for (const [color, count] of colors) {
    const red = Number.parseInt(color.slice(1, 3), 16);
    const green = Number.parseInt(color.slice(3, 5), 16);
    const blue = Number.parseInt(color.slice(5, 7), 16);

    for (let pixelIndex = 0; pixelIndex < count; pixelIndex += 1) {
      data[dataIndex] = red;
      data[dataIndex + 1] = green;
      data[dataIndex + 2] = blue;
      data[dataIndex + 3] = 255;
      dataIndex += 4;
    }
  }

  return data;
}

describe("suggestPaletteSize", () => {
  it("keeps every color when the source fits the palette limit", () => {
    const grays = Array.from({ length: MAX_PALETTE_SIZE }, (_, index) => [index, index, index]);
    expect(suggestPaletteSize(toPixelData(grays))).toBe(MAX_PALETTE_SIZE);
  });

  it("suggests the minimum when every shade looks nearly the same", () => {
    const shades = Array.from({ length: 20 }, (_, index) => [
      [200 + index, 30, 30],
      [30, 30, 200 + index],
    ]).flat();
    expect(suggestPaletteSize(toPixelData(shades))).toBe(8);
  });

  it("ignores rare edge shades in flat artwork", () => {
    const flat = Array.from({ length: 30_000 }, (_, index) => (index % 2 === 0 ? [255, 255, 255] : [220, 30, 30]));
    const levels = [0, 85, 170, 255];
    const edges = levels.flatMap((red) => levels.flatMap((green) => levels.map((blue) => [red, green, blue])));
    expect(suggestPaletteSize(toPixelData([...flat, ...edges]))).toBe(8);
  });

  it("stops at the maximum for a very colorful image", () => {
    const levels = [0, 85, 170, 255];
    const varied = levels.flatMap((red) => levels.flatMap((green) => levels.map((blue) => [red, green, blue])));
    expect(suggestPaletteSize(toPixelData(varied))).toBe(24);
  });
});

function toPixelData(colors: number[][]) {
  return new Uint8ClampedArray(colors.flatMap(([red, green, blue]) => [red, green, blue, 255]));
}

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

    expect(getDefaultGridSize({ cellBudget, measurement: photo })).toEqual(
      getRecommendedGridSize(900, 1600, cellBudget)
    );
    expect(getDefaultGridSize({ cellBudget, measurement: primeArt })).toEqual(
      getRecommendedGridSize(257, 251, cellBudget)
    );
  });
});
