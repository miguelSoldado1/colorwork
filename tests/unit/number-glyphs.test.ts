import { afterEach, describe, expect, it, vi } from "vitest";
import { createNumberGlyphAtlas, numberGlyphAlpha, numberGlyphScale } from "@/coloring/number-glyphs";

interface PaintedPixel {
  color: string;
  x: number;
  y: number;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("createNumberGlyphAtlas", () => {
  it("renders representative digits and composes multi-digit labels with a one-pixel gap", () => {
    const { canvas, pixels, sprites } = createAtlas(10);

    expect(readSprite(pixels, sprites[0], "unselected")).toEqual(["010", "110", "010", "010", "111"]);
    expect(readSprite(pixels, sprites[3], "unselected")).toEqual(["101", "101", "111", "001", "001"]);
    expect(readSprite(pixels, sprites[6], "unselected")).toEqual(["111", "001", "001", "001", "001"]);
    expect(readSprite(pixels, sprites[9], "unselected")).toEqual([
      "0100111",
      "1100101",
      "0100101",
      "0100101",
      "1110111",
    ]);
    expect(sprites[9].x + sprites[9].width).toBeLessThanOrEqual(canvas.width);
  });

  it("draws identical glyphs in separate selected and unselected semantic colors", () => {
    const { pixels, sprites } = createAtlas(1);
    const [sprite] = sprites;

    expect(readSprite(pixels, sprite, "selected")).toEqual(readSprite(pixels, sprite, "unselected"));
    expect(new Set(pixels.map(({ color }) => color))).toEqual(new Set(["selected", "unselected"]));
  });
});

describe("numberGlyphScale", () => {
  it("is bound by whichever of the glyph's width and height runs out first", () => {
    expect(numberGlyphScale(40, 3, 5)).toBe(3);
    expect(numberGlyphScale(40, 7, 5)).toBe(2);
  });

  it("never returns a fractional or zero scale, which would drop glyph rows", () => {
    for (let cellSize = 0.5; cellSize < 80; cellSize += 0.25) {
      const scale = numberGlyphScale(cellSize, 7, 5);

      expect(Number.isInteger(scale)).toBe(true);
      expect(scale).toBeGreaterThanOrEqual(1);
    }
  });
});

describe("numberGlyphAlpha", () => {
  it("keeps labels at full strength when cells leave room around them", () => {
    expect(numberGlyphAlpha(14, 7, 5)).toBe(1);
    expect(numberGlyphAlpha(40, 7, 5)).toBe(1);
  });

  it("fades labels as cells get tight without hiding them", () => {
    const tight = numberGlyphAlpha(10, 7, 5);
    const overlapping = numberGlyphAlpha(2, 7, 5);

    expect(tight).toBeLessThan(1);
    expect(overlapping).toBeLessThan(tight);
    expect(overlapping).toBeGreaterThan(0);
  });
});

function createAtlas(labelCount: number) {
  const pixels: PaintedPixel[] = [];
  const context = {
    fillRect(x: number, y: number) {
      pixels.push({ color: this.fillStyle, x, y });
    },
    fillStyle: "",
    imageSmoothingEnabled: true,
  };
  const canvas = {
    getContext: () => context,
    height: 0,
    width: 0,
  };
  vi.stubGlobal("document", {
    createElement: () => canvas,
  });

  return {
    ...createNumberGlyphAtlas(labelCount, { selected: "selected", unselected: "unselected" }),
    pixels,
  };
}

function readSprite(
  pixels: PaintedPixel[],
  sprite: ReturnType<typeof createNumberGlyphAtlas>["sprites"][number],
  color: string
) {
  const sourceY = color === "selected" ? sprite.selectedY : sprite.unselectedY;
  const paintedCoordinates = new Set(
    pixels.filter((pixel) => pixel.color === color).map((pixel) => `${pixel.x - sprite.x},${pixel.y - sourceY}`)
  );

  return Array.from({ length: sprite.height }, (_unusedRow, rowIndex) =>
    Array.from({ length: sprite.width }, (_unusedColumn, columnIndex) =>
      paintedCoordinates.has(`${columnIndex},${rowIndex}`) ? "1" : "0"
    ).join("")
  );
}
