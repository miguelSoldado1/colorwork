export type ResampleMode = "average" | "dominant";

interface Block {
  data: Uint8ClampedArray;
  factor: number;
  left: number;
  top: number;
  width: number;
}

interface ResampleOptions {
  data: Uint8ClampedArray;
  factor: number;
  height: number;
  mode: ResampleMode;
  width: number;
}

export function resampleBlocks({ data, factor, height, mode, width }: ResampleOptions) {
  if (!(Number.isInteger(factor) && factor >= 1 && width % factor === 0 && height % factor === 0)) {
    throw new RangeError("The sample size must divide the source evenly.");
  }

  const gridWidth = width / factor;
  const gridHeight = height / factor;
  const output = new Uint8ClampedArray(gridWidth * gridHeight * 4);
  const readBlock = mode === "average" ? averageBlock : dominantBlock;

  for (let cellY = 0; cellY < gridHeight; cellY += 1) {
    for (let cellX = 0; cellX < gridWidth; cellX += 1) {
      const [red, green, blue] = readBlock({ data, factor, left: cellX * factor, top: cellY * factor, width });
      const offset = (cellY * gridWidth + cellX) * 4;
      output[offset] = red;
      output[offset + 1] = green;
      output[offset + 2] = blue;
      output[offset + 3] = 255;
    }
  }

  return output;
}

export function countDistinctColors(data: Uint8ClampedArray, limit: number) {
  const colors = new Set<number>();
  for (let offset = 0; offset < data.length; offset += 4) {
    colors.add(toColorKey(data, offset));
    if (colors.size > limit) {
      break;
    }
  }
  return colors.size;
}

interface PixelData {
  data: Uint8ClampedArray;
  height: number;
  width: number;
}

export function measurePixelArt({ data, height, width }: PixelData, colorLimit: number) {
  const colors = new Set<number>();
  let pixelScale = 0;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const offset = (y * width + x) * 4;
      const key = toColorKey(data, offset);
      if (colors.size <= colorLimit) {
        colors.add(key);
      }
      if (pixelScale !== 1 && x > 0 && key !== toColorKey(data, offset - 4)) {
        pixelScale = greatestCommonDivisor(pixelScale, x);
      }
      if (pixelScale !== 1 && y > 0 && key !== toColorKey(data, offset - width * 4)) {
        pixelScale = greatestCommonDivisor(pixelScale, y);
      }
    }

    if (pixelScale === 1 && colors.size > colorLimit) {
      break;
    }
  }

  return {
    colorCount: colors.size,
    pixelScale: pixelScale === 0 ? 1 : greatestCommonDivisor(pixelScale, greatestCommonDivisor(width, height)),
  };
}

export function greatestCommonDivisor(first: number, second: number): number {
  return second === 0 ? first : greatestCommonDivisor(second, first % second);
}

function averageBlock({ data, factor, left, top, width }: Block) {
  let red = 0;
  let green = 0;
  let blue = 0;

  for (let y = top; y < top + factor; y += 1) {
    for (let x = left; x < left + factor; x += 1) {
      const offset = (y * width + x) * 4;
      red += data[offset];
      green += data[offset + 1];
      blue += data[offset + 2];
    }
  }

  const area = factor * factor;
  return [Math.round(red / area), Math.round(green / area), Math.round(blue / area)] as const;
}

const dominantCounts = new Map<number, number>();

function dominantBlock({ data, factor, left, top, width }: Block) {
  let dominantKey = 0;
  let dominantCount = 0;
  dominantCounts.clear();

  for (let y = top; y < top + factor; y += 1) {
    for (let x = left; x < left + factor; x += 1) {
      const key = toColorKey(data, (y * width + x) * 4);
      const count = (dominantCounts.get(key) ?? 0) + 1;
      dominantCounts.set(key, count);
      if (count > dominantCount) {
        dominantCount = count;
        dominantKey = key;
      }
    }
  }

  return [Math.floor(dominantKey / 65_536), Math.floor(dominantKey / 256) % 256, dominantKey % 256] as const;
}

function toColorKey(data: Uint8ClampedArray, offset: number) {
  return data[offset] * 65_536 + data[offset + 1] * 256 + data[offset + 2];
}
