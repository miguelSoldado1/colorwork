import { describe, expect, it } from "vitest";
import {
  countPixelColors,
  createIndexedPixelData,
  MAX_PALETTE_SIZE,
  suggestPaletteSize,
} from "../../src/image-import/quantize-colors";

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

  it.each([0, 1.5, 256])("rejects invalid palette size %s", (paletteSize) => {
    expect(() => createIndexedPixelData(createPixelData([["#123456", 1]]), paletteSize)).toThrow(RangeError);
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
