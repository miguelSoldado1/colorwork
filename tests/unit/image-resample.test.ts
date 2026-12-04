import { describe, expect, it } from "vitest";
import { measureRegions } from "../../import-lab/lab-pipelines";
import { countDistinctColors, measurePixelArt, resampleBlocks } from "../../src/coloring/image-resample";

function createImage(width: number, height: number, colorAt: (x: number, y: number) => readonly number[]) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      data.set([...colorAt(x, y), 255], (y * width + x) * 4);
    }
  }
  return data;
}

const NATIVE = [
  [255, 0, 0],
  [0, 0, 255],
  [0, 128, 0],
  [255, 255, 255],
];

function nativeColor(x: number, y: number) {
  return NATIVE[y * 2 + x];
}

describe("resampleBlocks", () => {
  it("returns the exact native pixels of aligned upscaled art in both modes", () => {
    const upscaled = createImage(8, 8, (x, y) => nativeColor(Math.floor(x / 4), Math.floor(y / 4)));
    const native = createImage(2, 2, nativeColor);

    expect(resampleBlocks({ data: upscaled, factor: 4, height: 8, mode: "average", width: 8 })).toEqual(native);
    expect(resampleBlocks({ data: upscaled, factor: 4, height: 8, mode: "dominant", width: 8 })).toEqual(native);
  });

  it("averages mixed blocks but keeps a source color in dominant mode", () => {
    const stripes = createImage(4, 1, (x) => (x < 3 ? [0, 0, 0] : [255, 255, 255]));
    const mixed = createImage(4, 4, (x) => (x < 3 ? [0, 0, 0] : [255, 255, 255]));

    expect(
      Array.from(resampleBlocks({ data: mixed, factor: 4, height: 4, mode: "average", width: 4 }).slice(0, 3))
    ).toEqual([64, 64, 64]);
    expect(
      Array.from(resampleBlocks({ data: mixed, factor: 4, height: 4, mode: "dominant", width: 4 }).slice(0, 3))
    ).toEqual([0, 0, 0]);
    expect(() => resampleBlocks({ data: stripes, factor: 3, height: 1, mode: "average", width: 4 })).toThrow(
      RangeError
    );
  });
});

describe("countDistinctColors", () => {
  it("stops counting once past the limit", () => {
    const gradient = createImage(16, 16, (x, y) => [x * 16, y * 16, 0]);

    expect(countDistinctColors(gradient, 1000)).toBe(256);
    expect(countDistinctColors(gradient, 10)).toBe(11);
  });
});

describe("measureRegions", () => {
  it("counts four-connected regions and single cells", () => {
    const pixels = new Uint8Array([0, 0, 1, 0, 1, 0, 2, 2, 0]);

    expect(measureRegions(pixels, 3, 3)).toEqual({ regions: 5, singleCells: 2 });
  });
});

describe("measurePixelArt", () => {
  it("finds the whole-pixel scale of upscaled art", () => {
    const upscaled = createImage(8, 8, (x, y) => nativeColor(Math.floor(x / 4), Math.floor(y / 4)));

    expect(measurePixelArt({ data: upscaled, height: 8, width: 8 }, 256)).toEqual({ colorCount: 4, pixelScale: 4 });
  });

  it("reports a scale of one when any edge falls between whole pixels", () => {
    const shifted = createImage(8, 8, (x, y) => nativeColor(x < 3 ? 0 : 1, Math.floor(y / 4)));

    expect(measurePixelArt({ data: shifted, height: 8, width: 8 }, 256).pixelScale).toBe(1);
  });

  it("reports a scale of one for a solid image with no edges", () => {
    const solid = createImage(96, 96, () => [140, 173, 153]);

    expect(measurePixelArt({ data: solid, height: 96, width: 96 }, 256)).toEqual({ colorCount: 1, pixelScale: 1 });
  });

  it("stops counting colors past the limit", () => {
    const gradient = createImage(16, 16, (x, y) => [x * 16, y * 16, 0]);

    expect(measurePixelArt({ data: gradient, height: 16, width: 16 }, 10)).toEqual({ colorCount: 11, pixelScale: 1 });
  });
});
