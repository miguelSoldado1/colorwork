import { parseHexColor } from "@/coloring/pixel-raster";
import { type Oklab, oklabDistance, toOklab } from "./oklab";

const NEIGHBOR_WEIGHT = 0.03;
const MAX_PASSES = 6;

interface SpeckCleanup {
  data: Uint8ClampedArray;
  height: number;
  palette: string[];
  targetPixels: Uint8Array;
  width: number;
}

interface CellChoice {
  cellLab: Oklab;
  current: number;
  neighbors: number[];
  paletteLabs: Oklab[];
}

export function cleanUpSpecks({ data, height, palette, targetPixels, width }: SpeckCleanup) {
  const paletteLabs = palette.map((color) => {
    const [red, green, blue] = parseHexColor(color);
    return toOklab(red, green, blue);
  });

  const cellLabs = Array.from({ length: targetPixels.length }, (_, index) =>
    toOklab(data[index * 4], data[index * 4 + 1], data[index * 4 + 2])
  );

  const pixels = targetPixels.slice();

  for (let pass = 0; pass < MAX_PASSES; pass += 1) {
    let changed = false;
    for (let index = 0; index < pixels.length; index += 1) {
      const neighbors = getNeighbors(index, width, height).map((neighbor) => pixels[neighbor]);
      const choice = chooseColor({ cellLab: cellLabs[index], current: pixels[index], neighbors, paletteLabs });
      changed ||= choice !== pixels[index];
      pixels[index] = choice;
    }
    if (!changed) {
      break;
    }
  }

  return compactPalette(palette, pixels);
}

function chooseColor({ cellLab, current, neighbors, paletteLabs }: CellChoice) {
  const cost = (color: number) =>
    oklabDistance(cellLab, paletteLabs[color]) +
    NEIGHBOR_WEIGHT * neighbors.filter((neighbor) => neighbor !== color).length;
  let best = current;
  let bestCost = cost(current);
  for (const candidate of new Set(neighbors)) {
    const candidateCost = cost(candidate);
    if (candidateCost < bestCost) {
      best = candidate;
      bestCost = candidateCost;
    }
  }

  return best;
}

function getNeighbors(index: number, width: number, height: number) {
  const x = index % width;
  const neighbors: number[] = [];
  if (x > 0) {
    neighbors.push(index - 1);
  }
  if (x < width - 1) {
    neighbors.push(index + 1);
  }
  if (index >= width) {
    neighbors.push(index - width);
  }
  if (index < width * (height - 1)) {
    neighbors.push(index + width);
  }

  return neighbors;
}

function compactPalette(palette: string[], pixels: Uint8Array) {
  const counts = new Array<number>(palette.length).fill(0);
  for (const pixel of pixels) {
    counts[pixel] += 1;
  }
  const order = palette
    .map((_, index) => index)
    .filter((index) => counts[index] > 0)
    .toSorted((left, right) => counts[right] - counts[left]);
  const remap = new Uint8Array(palette.length);
  order.forEach((oldIndex, newIndex) => {
    remap[oldIndex] = newIndex;
  });

  return { palette: order.map((index) => palette[index]), targetPixels: pixels.map((pixel) => remap[pixel]) };
}
