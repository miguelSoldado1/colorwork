import { createSimplifiedPuzzleId } from "@/coloring/export-puzzle";
import { getCanvasContext, readThemeColor } from "@/coloring/pixel-raster";
import { constrainArtworkName } from "@/levels/artwork-name";
import { type CropRect, type CropSize, getImageCropRect, type ImageCrop } from "./image-crop";
import { countDistinctColors, greatestCommonDivisor, measurePixelArt, resampleBlocks } from "./image-resample";
import { fromOklab, type Oklab, oklabDistance, toOklab } from "./oklab";
import { cleanUpSpecks } from "./speck-cleanup";
import type { PuzzleDefinition } from "@/coloring/types";

export const MAX_IMPORT_CELL_COUNT = 65_536;
export const DEFAULT_IMPORT_CELL_COUNT = 10_000;
export const MAX_IMPORT_GRID_SIDE = 512;

export const MAX_IMPORT_FILE_BYTES = 12 * 1024 * 1024;
export const MAX_SOURCE_PIXEL_COUNT = 25_000_000;
const MAX_SAMPLE_PIXEL_COUNT = 4_194_304;

export const IMPORT_ACCEPT = "image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp";
const SUPPORTED_IMAGE_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);
const SUPPORTED_IMAGE_EXTENSION_PATTERN = /\.(?:png|jpe?g|webp)$/i;

const FILE_EXTENSION_PATTERN = /\.[^.]+$/;
const FILE_NAME_SEPARATOR_PATTERN = /[-_]+/g;

export const MAX_PALETTE_SIZE = 32;
const MAX_INDEXED_COLORS = 255;
const PIXEL_ART_COLOR_LIMIT = 256;
const K_MEANS_ITERATIONS = 6;

const MIN_SUGGESTED_PALETTE_SIZE = 8;
const MAX_SUGGESTED_PALETTE_SIZE = 24;
const SIMILAR_COLOR_DISTANCE = 0.05;
const RARE_COLOR_SHARE = 0.0025;

interface WeightedColor {
  blue: number;
  count: number;
  green: number;
  red: number;
}

interface LabColor extends WeightedColor {
  lab: Oklab;
}

type LabPopulation = Pick<LabColor, "count" | "lab">;

interface QuantizedPalette {
  colorIndexes: Map<number, number>;
  colors: WeightedColor[];
}

export interface ImageImportSource {
  bitmap: ImageBitmap;
  colorCount: number;
  defaultGridSize: GridSize;
  detectedColorCount: number;
  fileName: string;
  height: number;
  pixelScale: number;
  suggestedPaletteSize: number;
  width: number;
}

interface GridSize {
  height: number;
  width: number;
}

interface DefaultGridOptions {
  cellBudget: number;
  measurement: SourceMeasurement;
}

interface SourceMeasurement {
  colorCount: number;
  height: number;
  pixelScale: number;
  width: number;
}

export interface ImageImportOptions {
  crop?: ImageCrop;
  height: number;
  name: string;
  paletteSize: number;
  speckCleanup?: boolean;
  width: number;
}

export interface ImageImportPreview {
  detectedColorCount: number;
  puzzle: PuzzleDefinition;
}

export interface IndexedPixelData {
  palette: string[];
  targetPixels: Uint8Array;
}

export function isSupportedImageFile(file: { name: string; type: string }) {
  if (SUPPORTED_IMAGE_TYPES.has(file.type)) {
    return true;
  }

  return (
    (file.type === "" || file.type === "application/octet-stream") && SUPPORTED_IMAGE_EXTENSION_PATTERN.test(file.name)
  );
}

export function isSourceImageSizeSupported(width: number, height: number) {
  return (
    Number.isSafeInteger(width) &&
    Number.isSafeInteger(height) &&
    width >= 1 &&
    height >= 1 &&
    width * height <= MAX_SOURCE_PIXEL_COUNT
  );
}

export function getRecommendedGridSize(sourceWidth: number, sourceHeight: number, cellBudget = MAX_IMPORT_CELL_COUNT) {
  const scale = Math.min(
    1,
    MAX_IMPORT_GRID_SIDE / Math.max(sourceWidth, sourceHeight),
    Math.sqrt(cellBudget / (sourceWidth * sourceHeight))
  );

  return {
    height: Math.max(1, Math.floor(sourceHeight * scale)),
    width: Math.max(1, Math.floor(sourceWidth * scale)),
  };
}

export function getLargestGridSize(width: number, height: number) {
  const scale = Math.min(
    MAX_IMPORT_GRID_SIDE / Math.max(width, height),
    Math.sqrt(MAX_IMPORT_CELL_COUNT / (width * height))
  );

  return {
    height: Math.max(1, Math.floor(height * scale)),
    width: Math.max(1, Math.floor(width * scale)),
  };
}

interface ImportCropOptions {
  crop: ImageCrop;
  grid: GridSize;
  source: ImageImportSource;
}

interface CropPlanOptions {
  aspect: CropSize;
  cellSize: number;
  crop: ImageCrop;
  source: ImageImportSource;
}

export function getImportCropRect({ crop, grid, source }: ImportCropOptions) {
  const rect = getImageCropRect(crop, source, grid);
  return isPixelArtSource(source) ? snapCropRect({ grid, rect, source }) : rect;
}

export function getCropCellSize(options: ImportCropOptions) {
  return getImportCropRect(options).width / options.grid.width;
}

export function planImportCrop({ aspect, cellSize, crop, source }: CropPlanOptions) {
  const target = getImageCropRect(crop, source, aspect);
  const countCells =
    isPixelArtSource(source) && Number.isInteger(cellSize / source.pixelScale)
      ? (value: number) => Math.floor(value + 1e-9)
      : Math.round;
  const grid = getRecommendedGridSize(
    Math.max(1, countCells(target.width / cellSize)),
    Math.max(1, countCells(target.height / cellSize))
  );

  return { grid, rect: getImportCropRect({ crop, grid, source }) };
}

function snapCropRect({ grid, rect, source }: { grid: GridSize; rect: CropRect; source: ImageImportSource }) {
  const step = source.pixelScale;
  const unit = Math.floor(rect.width / grid.width / step + 1e-9) * step;
  const width = grid.width * unit;
  const height = grid.height * unit;
  if (unit < step || rect.width - width >= unit || rect.height - height >= unit) {
    return rect;
  }

  return {
    height,
    width,
    x: snapToStep({ limit: source.width - width, start: rect.x + (rect.width - width) / 2, step }),
    y: snapToStep({ limit: source.height - height, start: rect.y + (rect.height - height) / 2, step }),
  };
}

export function isPixelArtSource(source: ImageImportSource) {
  return source.colorCount <= PIXEL_ART_COLOR_LIMIT;
}

function snapToStep({ limit, start, step }: { limit: number; start: number; step: number }) {
  return Math.min(Math.max(Math.round(start / step) * step, 0), Math.floor(limit / step) * step);
}

export function getMaximumImportGridSide(otherSide: number) {
  return Math.min(MAX_IMPORT_GRID_SIDE, Math.floor(MAX_IMPORT_CELL_COUNT / Math.max(1, otherSide)));
}

export function getImportName(fileName: string) {
  const name = fileName.replace(FILE_EXTENSION_PATTERN, "").replaceAll(FILE_NAME_SEPARATOR_PATTERN, " ").trim();
  return constrainArtworkName(name.replace(/\b\w/g, (letter) => letter.toUpperCase()));
}

export function measureRenderedColors(render: ImageRender) {
  const data = renderImage(render);

  return { detectedColorCount: countPixelColors(data), suggestedPaletteSize: suggestPaletteSize(data) };
}

export function measureImageSource(bitmap: ImageBitmap): SourceMeasurement {
  const { height, width } = bitmap;
  if (width * height > MAX_SAMPLE_PIXEL_COUNT) {
    return { colorCount: PIXEL_ART_COLOR_LIMIT + 1, height, pixelScale: 1, width };
  }

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = getCanvasContext(canvas, { willReadFrequently: true });
  context.fillStyle = readThemeColor(document.documentElement, "--color-canvas");
  context.fillRect(0, 0, width, height);
  context.drawImage(bitmap, 0, 0);
  const { data } = context.getImageData(0, 0, width, height);
  return { ...measurePixelArt({ data, height, width }, PIXEL_ART_COLOR_LIMIT), height, width };
}

export function getDefaultGridSize({ cellBudget, measurement }: DefaultGridOptions) {
  const artWidth = measurement.width / measurement.pixelScale;
  const artHeight = measurement.height / measurement.pixelScale;
  const recommended = getRecommendedGridSize(artWidth, artHeight, cellBudget);
  const fitsArt = recommended.width === artWidth && recommended.height === artHeight;
  if (fitsArt || measurement.colorCount > PIXEL_ART_COLOR_LIMIT) {
    return recommended;
  }

  const divisorLimit = greatestCommonDivisor(artWidth, artHeight);
  let best: GridSize | undefined;
  let bestDistance = Math.log(2);

  for (let divisor = 2; divisor <= divisorLimit; divisor += 1) {
    const size = { height: artHeight / divisor, width: artWidth / divisor };
    const distance = Math.abs(Math.log((size.width * size.height) / cellBudget));
    if (divisorLimit % divisor === 0 && isWithinImportLimits(size) && distance <= bestDistance) {
      best = size;
      bestDistance = distance;
    }
  }

  return best ?? recommended;
}

function isWithinImportLimits({ height, width }: GridSize) {
  return Math.max(width, height) <= MAX_IMPORT_GRID_SIDE && width * height <= MAX_IMPORT_CELL_COUNT;
}

export function createPuzzleFromImage(source: ImageImportSource, options: ImageImportOptions): PuzzleDefinition {
  const data = renderImportImage(source, options);
  return createPuzzleFromPixelData(data, options);
}

export function createImageImportPreview(source: ImageImportSource, options: ImageImportOptions): ImageImportPreview {
  const data = renderImportImage(source, options);

  return {
    detectedColorCount: countPixelColors(data),
    puzzle: createPuzzleFromPixelData(data, options),
  };
}

function renderImportImage(source: ImageImportSource, { crop, height, width }: ImageImportOptions) {
  const rect = crop ? getImportCropRect({ crop, grid: { height, width }, source }) : undefined;
  return renderImage({ bitmap: source.bitmap, height, rect, width });
}

function createPuzzleFromPixelData(data: Uint8ClampedArray, options: ImageImportOptions) {
  const quantized = createIndexedPixelData(data, options.paletteSize);
  const indexedPixels = options.speckCleanup
    ? cleanUpSpecks({ ...quantized, data, height: options.height, width: options.width })
    : quantized;
  const name = constrainArtworkName(options.name);

  return {
    height: options.height,
    id: createImportedPuzzleId(name),
    name,
    ...indexedPixels,
    width: options.width,
  };
}

export function createImportedPuzzleId(name: string) {
  return `${createSimplifiedPuzzleId(name)}-${Date.now().toString(36)}`;
}

export function createIndexedPixelData(data: Uint8ClampedArray, paletteSize: number): IndexedPixelData {
  validatePixelData(data);
  if (!(Number.isInteger(paletteSize) && paletteSize >= 1 && paletteSize <= MAX_INDEXED_COLORS)) {
    throw new RangeError(`Palette size must be an integer between 1 and ${MAX_INDEXED_COLORS}.`);
  }

  const colors = collectColors(data);
  const quantizedPalette = colors.length <= paletteSize ? undefined : createQuantizedPalette(colors, paletteSize);
  const paletteColors = quantizedPalette?.colors ?? colors.toSorted((left, right) => right.count - left.count);
  const targetPixels = mapPixelsToPalette(data, paletteColors, quantizedPalette?.colorIndexes);

  return {
    palette: paletteColors.map(toHexColor),
    targetPixels,
  };
}

export function countPixelColors(data: Uint8ClampedArray) {
  validatePixelData(data);
  return collectColors(data).length;
}

export function suggestPaletteSize(data: Uint8ClampedArray) {
  validatePixelData(data);
  const colors = collectColors(data);
  if (colors.length <= MAX_PALETTE_SIZE) {
    return MAX_PALETTE_SIZE;
  }

  const groups: LabPopulation[] = createQuantizedPalette(colors, MAX_PALETTE_SIZE).colors.map(
    ({ blue, count, green, red }) => ({ count, lab: toOklab(red, green, blue) })
  );

  while (groups.length > 1) {
    const { distance, first, second } = findClosestPair(groups);
    if (distance >= SIMILAR_COLOR_DISTANCE) {
      break;
    }

    const pair = [groups[first], groups[second]];
    groups[first] = { count: sumPopulation(pair), lab: getCentroid(pair) };
    groups.splice(second, 1);
  }

  const rareColorLimit = (data.length / 4) * RARE_COLOR_SHARE;
  const commonGroups = groups.filter((group) => group.count >= rareColorLimit);
  return Math.min(MAX_SUGGESTED_PALETTE_SIZE, Math.max(MIN_SUGGESTED_PALETTE_SIZE, commonGroups.length));
}

function findClosestPair(groups: LabPopulation[]) {
  let closest = { distance: Number.POSITIVE_INFINITY, first: 0, second: 0 };
  for (let first = 0; first < groups.length; first += 1) {
    for (let second = first + 1; second < groups.length; second += 1) {
      const distance = oklabDistance(groups[first].lab, groups[second].lab);
      if (distance < closest.distance) {
        closest = { distance, first, second };
      }
    }
  }

  return closest;
}

interface ImageRender {
  bitmap: ImageBitmap;
  height: number;
  rect?: CropRect;
  width: number;
}

function renderImage({ bitmap, height, rect: cropRect, width }: ImageRender) {
  const rect = cropRect ?? { height: bitmap.height, width: bitmap.width, x: 0, y: 0 };
  const sourceRatio = Math.max(rect.width / width, rect.height / height);
  const factorLimit = Math.floor(Math.sqrt(MAX_SAMPLE_PIXEL_COUNT / (width * height)));
  const factor = Math.max(1, Math.min(factorLimit, Math.ceil(sourceRatio)));
  const sampleWidth = width * factor;
  const sampleHeight = height * factor;

  const canvas = document.createElement("canvas");
  canvas.width = sampleWidth;
  canvas.height = sampleHeight;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) {
    throw new Error("This browser could not prepare the image.");
  }

  context.fillStyle = readThemeColor(document.documentElement, "--color-canvas");
  context.fillRect(0, 0, sampleWidth, sampleHeight);
  context.imageSmoothingEnabled = false;
  context.drawImage(bitmap, rect.x, rect.y, rect.width, rect.height, 0, 0, sampleWidth, sampleHeight);

  const { data } = context.getImageData(0, 0, sampleWidth, sampleHeight);
  const fewColors = countDistinctColors(data, PIXEL_ART_COLOR_LIMIT) <= PIXEL_ART_COLOR_LIMIT;
  return resampleBlocks({
    data,
    factor,
    height: sampleHeight,
    mode: fewColors ? "dominant" : "average",
    width: sampleWidth,
  });
}

function collectColors(data: Uint8ClampedArray) {
  const counts = new Map<number, number>();

  for (let index = 0; index < data.length; index += 4) {
    const key = toColorKey(data[index], data[index + 1], data[index + 2]);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  return Array.from(counts, ([key, count]) => ({
    blue: key % 256,
    count,
    green: Math.floor(key / 256) % 256,
    red: Math.floor(key / 65_536),
  }));
}

function createQuantizedPalette(colors: WeightedColor[], paletteSize: number) {
  const labColors = colors.map((color) => ({ ...color, lab: toOklab(color.red, color.green, color.blue) }));
  let centroids = splitByMedianCut(labColors, paletteSize).map(getCentroid);
  let clusters = assignToCentroids(labColors, centroids);

  for (let iteration = 0; iteration < K_MEANS_ITERATIONS; iteration += 1) {
    centroids = clusters.map((cluster) =>
      cluster.length > 0 ? getCentroid(cluster) : getWorstFit(labColors, centroids)
    );

    clusters = assignToCentroids(labColors, centroids);
  }

  const entries = new Map<number, WeightedColor & { clusters: WeightedColor[][] }>();
  for (const cluster of clusters) {
    if (cluster.length === 0) {
      continue;
    }

    const color = fromOklab(getCentroid(cluster));
    const key = toColorKey(color.red, color.green, color.blue);
    const entry = entries.get(key) ?? { ...color, clusters: [], count: 0 };
    entry.count += sumPopulation(cluster);
    entry.clusters.push(cluster);
    entries.set(key, entry);
  }

  const colorIndexes = new Map<number, number>();
  const paletteColors = Array.from(entries.values())
    .toSorted((left, right) => right.count - left.count)
    .map(({ clusters: entryClusters, ...color }, paletteIndex) => {
      for (const member of entryClusters.flat()) {
        colorIndexes.set(toColorKey(member.red, member.green, member.blue), paletteIndex);
      }
      return color;
    });

  return { colorIndexes, colors: paletteColors } satisfies QuantizedPalette;
}

function splitByMedianCut(colors: LabColor[], paletteSize: number) {
  const buckets = [colors];

  while (buckets.length < paletteSize) {
    let splitIndex = -1;
    let splitScore = 0;

    for (let index = 0; index < buckets.length; index += 1) {
      const score = getLabRange(buckets[index]).size * sumPopulation(buckets[index]);
      if (buckets[index].length > 1 && score > splitScore) {
        splitIndex = index;
        splitScore = score;
      }
    }

    if (splitIndex < 0) {
      break;
    }

    const [bucket] = buckets.splice(splitIndex, 1);
    buckets.push(...splitBucket(bucket));
  }

  return buckets;
}

function getLabRange(colors: LabColor[]) {
  const minimum = [Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY];
  const maximum = [Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY];

  for (const { lab } of colors) {
    for (let channel = 0; channel < 3; channel += 1) {
      minimum[channel] = Math.min(minimum[channel], lab[channel]);
      maximum[channel] = Math.max(maximum[channel], lab[channel]);
    }
  }

  const ranges = maximum.map((value, channel) => value - minimum[channel]);
  const size = Math.max(...ranges);
  return { channel: ranges.indexOf(size), size };
}

function splitBucket(bucket: LabColor[]) {
  const { channel } = getLabRange(bucket);
  const sortedColors = bucket.toSorted((first, second) => first.lab[channel] - second.lab[channel]);
  const midpoint = sumPopulation(bucket) / 2;
  let population = sortedColors[0].count;
  let splitAt = 1;

  while (splitAt < sortedColors.length - 1 && population < midpoint) {
    population += sortedColors[splitAt].count;
    splitAt += 1;
  }

  return [sortedColors.slice(0, splitAt), sortedColors.slice(splitAt)];
}

function getCentroid(colors: LabPopulation[]): Oklab {
  const sum = [0, 0, 0];
  let population = 0;

  for (const { count, lab } of colors) {
    sum[0] += lab[0] * count;
    sum[1] += lab[1] * count;
    sum[2] += lab[2] * count;
    population += count;
  }

  return [sum[0] / population, sum[1] / population, sum[2] / population];
}

function assignToCentroids(colors: LabColor[], centroids: Oklab[]) {
  const clusters: LabColor[][] = centroids.map(() => []);

  for (const color of colors) {
    let closestIndex = 0;
    let closestDistance = Number.POSITIVE_INFINITY;
    for (let index = 0; index < centroids.length; index += 1) {
      const distance = oklabDistance(color.lab, centroids[index]);
      if (distance < closestDistance) {
        closestDistance = distance;
        closestIndex = index;
      }
    }
    clusters[closestIndex].push(color);
  }

  return clusters;
}

function getWorstFit(colors: LabColor[], centroids: Oklab[]): Oklab {
  let [worst] = colors;
  let worstDistance = -1;
  for (const color of colors) {
    const distance = Math.min(...centroids.map((centroid) => oklabDistance(color.lab, centroid)));
    if (distance > worstDistance) {
      worst = color;
      worstDistance = distance;
    }
  }
  return worst.lab;
}

function mapPixelsToPalette(
  data: Uint8ClampedArray,
  palette: WeightedColor[],
  colorIndexes = new Map<number, number>()
) {
  const targetPixels = new Uint8Array(data.length / 4);

  for (let pixelIndex = 0, dataIndex = 0; dataIndex < data.length; pixelIndex += 1, dataIndex += 4) {
    const red = data[dataIndex];
    const green = data[dataIndex + 1];
    const blue = data[dataIndex + 2];
    const key = toColorKey(red, green, blue);
    let closestIndex = colorIndexes.get(key);

    if (closestIndex === undefined) {
      let closestDistance = Number.POSITIVE_INFINITY;
      closestIndex = 0;

      for (let paletteIndex = 0; paletteIndex < palette.length; paletteIndex += 1) {
        const color = palette[paletteIndex];
        const redDistance = red - color.red;
        const greenDistance = green - color.green;
        const blueDistance = blue - color.blue;
        const distance = redDistance ** 2 + greenDistance ** 2 + blueDistance ** 2;
        if (distance < closestDistance) {
          closestDistance = distance;
          closestIndex = paletteIndex;
        }
      }

      colorIndexes.set(key, closestIndex);
    }

    targetPixels[pixelIndex] = closestIndex;
  }

  return targetPixels;
}

function toColorKey(red: number, green: number, blue: number) {
  return red * 65_536 + green * 256 + blue;
}

function sumPopulation(colors: { count: number }[]) {
  let population = 0;
  for (const color of colors) {
    population += color.count;
  }
  return population;
}

function toHexColor(color: WeightedColor) {
  return `#${color.red.toString(16).padStart(2, "0")}${color.green
    .toString(16)
    .padStart(2, "0")}${color.blue.toString(16).padStart(2, "0")}`;
}

function validatePixelData(data: Uint8ClampedArray) {
  if (data.length === 0 || data.length % 4 !== 0) {
    throw new RangeError("Pixel data must contain one or more complete RGBA pixels.");
  }
}
