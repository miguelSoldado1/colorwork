import { inflateSync } from "node:zlib";
import { expect, it } from "vitest";
import { renderSocialImage, SOCIAL_IMAGE_HEIGHT, SOCIAL_IMAGE_WIDTH } from "../../scripts/vite/social-image";

it("centers the artwork at a whole-number scale on its most-used color", () => {
  const png = renderSocialImage({
    height: 2,
    palette: ["#ff0000", "#00ff00"],
    targetPixels: Uint8Array.from([1, 0, 0, 1]),
    width: 2,
  });

  expect(png.readUInt32BE(16)).toBe(SOCIAL_IMAGE_WIDTH);
  expect(png.readUInt32BE(20)).toBe(SOCIAL_IMAGE_HEIGHT);

  const paletteStart = png.indexOf("PLTE") + 4;
  expect([...png.subarray(paletteStart, paletteStart + 6)]).toEqual([255, 0, 0, 0, 255, 0]);

  const dataStart = png.indexOf("IDAT");
  const rows = inflateSync(png.subarray(dataStart + 4, dataStart + 4 + png.readUInt32BE(dataStart - 4)));
  const pixelAt = (x: number, y: number) => rows[y * (SOCIAL_IMAGE_WIDTH + 1) + 1 + x];

  expect(pixelAt(0, 0)).toBe(0);
  expect(pixelAt(600 - 267, 315 - 267)).toBe(1);
  expect(pixelAt(600, 315 - 267)).toBe(0);
  expect(pixelAt(600 + 266, 315 + 266)).toBe(1);
  expect(pixelAt(600 + 267, 315)).toBe(0);
});
