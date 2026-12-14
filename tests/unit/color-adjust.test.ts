import { describe, expect, it } from "vitest";
import { adjustColors } from "../../src/coloring/color-adjust";
import { toOklab } from "../../src/coloring/oklab";

const PIXELS = new Uint8ClampedArray([200, 80, 40, 255, 40, 120, 200, 255, 30, 30, 30, 255, 230, 230, 230, 255]);

function lightnessAt(data: Uint8ClampedArray, index: number) {
  return toOklab(data[index * 4], data[index * 4 + 1], data[index * 4 + 2])[0];
}

describe("adjustColors", () => {
  it("keeps colors within rounding at neutral settings", () => {
    const result = adjustColors({ contrast: 1, data: PIXELS, saturation: 1 });

    for (const [index, channel] of result.entries()) {
      expect(Math.abs(channel - PIXELS[index])).toBeLessThanOrEqual(1);
    }
  });

  it("turns colors gray at zero saturation", () => {
    const result = adjustColors({ contrast: 1, data: PIXELS, saturation: 0 });

    for (let offset = 0; offset < result.length; offset += 4) {
      expect(
        Math.max(result[offset], result[offset + 1], result[offset + 2]) - Math.min(...result.slice(offset, offset + 3))
      ).toBeLessThanOrEqual(1);
    }
  });

  it("spreads lightness apart as contrast rises", () => {
    const result = adjustColors({ contrast: 1.5, data: PIXELS, saturation: 1 });
    const before = lightnessAt(PIXELS, 3) - lightnessAt(PIXELS, 2);
    const after = lightnessAt(result, 3) - lightnessAt(result, 2);

    expect(after).toBeGreaterThan(before);
  });
});
