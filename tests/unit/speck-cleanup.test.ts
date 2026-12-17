import { describe, expect, it } from "vitest";
import { cleanUpSpecks } from "../../src/image-import/speck-cleanup";

function createCenteredSpeck(center: readonly number[]) {
  const data = new Uint8ClampedArray(9 * 4);
  for (let index = 0; index < 9; index += 1) {
    data.set(index === 4 ? [...center, 255] : [64, 64, 64, 255], index * 4);
  }
  const targetPixels = new Uint8Array(9);
  targetPixels[4] = 1;
  return { data, height: 3, targetPixels, width: 3 };
}

describe("cleanUpSpecks", () => {
  it("merges a lone cell that sits between two palette colors", () => {
    const result = cleanUpSpecks({ ...createCenteredSpeck([96, 96, 96]), palette: ["#404040", "#808080"] });

    expect(result.palette).toEqual(["#404040"]);
    expect([...result.targetPixels]).toEqual(new Array(9).fill(0));
  });

  it("keeps a lone cell that is clearly a different color", () => {
    const result = cleanUpSpecks({ ...createCenteredSpeck([255, 0, 0]), palette: ["#404040", "#ff0000"] });

    expect(result.palette).toEqual(["#404040", "#ff0000"]);
    expect(result.targetPixels[4]).toBe(1);
  });

  it("orders the palette by descending cell count", () => {
    const data = new Uint8ClampedArray(4 * 4);
    for (let index = 0; index < 4; index += 1) {
      data.set(index === 0 ? [64, 64, 64, 255] : [255, 0, 0, 255], index * 4);
    }

    const result = cleanUpSpecks({
      data,
      height: 1,
      palette: ["#404040", "#ff0000"],
      targetPixels: new Uint8Array([0, 1, 1, 1]),
      width: 4,
    });

    expect(result.palette).toEqual(["#ff0000", "#404040"]);
    expect([...result.targetPixels]).toEqual([1, 0, 0, 0]);
  });
});
