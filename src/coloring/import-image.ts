import { constrainArtworkName } from "@/levels/artwork-name";
import { createSimplifiedPuzzleId } from "./export-puzzle";
import { getImageCropRect, type ImageCrop } from "./image-crop";
import { countDistinctColors, greatestCommonDivisor, measurePixelArt, resampleBlocks } from "./image-resample";
import { getCanvasContext, readThemeColor } from "./pixel-raster";
import type { PuzzleDefinition } from "./types";

export const MAX_IMPORT_CELL_COUNT = 65_536;
export const DEFAULT_IMPORT_CELL_COUNT = 10_000;
export const MAX_IMPORT_GRID_SIDE = 512;
export const MAX_IMPORT_FILE_BYTES = 12 * 1024 * 1024;
export const MAX_SOURCE_PIXEL_COUNT = 25_000_000;
export const IMPORT_ACCEPT = "image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp";
const MAX_INDEXED_COLORS = 255;
const PIXEL_ART_COLOR_LIMIT = 256;
const MAX_SAMPLE_FACTOR = 16;
const MAX_SAMPLE_PIXEL_COUNT = 4_194_304;
const FILE_EXTENSION_PATTERN = /\.[^.]+$/;
const SUPPORTED_IMAGE_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);
const SUPPORTED_IMAGE_EXTENSION_PATTERN = /\.(?:png|jpe?g|webp)$/i;
const FILE_NAME_SEPARATOR_PATTERN = /[-_]+/g;

interface WeightedColor {
  blue: number;
  count: number;
  green: number;
  red: number;
}

interface ColorBucket {
  colors: WeightedColor[];
  population: number;
}

interface QuantizedPalette {
  colorIndexes: Map<number, number>;
  colors: WeightedColor[];
}

export interface ImageImportSource {
  bitmap: ImageBitmap;
  defaultGridSize: GridSize;
  detectedColorCount: number;
  fileName: string;
  height: number;
  pixelScale: number;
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

// Import defaults and source metadata.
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

/** Keeps the current cell density as the crop moves between zoom levels. */
export function getCropGridSize(grid: { height: number; width: number }, previousZoom: number, nextZoom: number) {
  const scale = previousZoom / nextZoom;
  return getRecommendedGridSize(
    Math.max(1, Math.round(grid.width * scale)),
    Math.max(1, Math.round(grid.height * scale))
  );
}

export function getMaximumImportGridSide(otherSide: number) {
  return Math.min(MAX_IMPORT_GRID_SIDE, Math.floor(MAX_IMPORT_CELL_COUNT / Math.max(1, otherSide)));
}

export function getImportName(fileName: string) {
  const name = fileName.replace(FILE_EXTENSION_PATTERN, "").replaceAll(FILE_NAME_SEPARATOR_PATTERN, " ").trim();
  return constrainArtworkName(name.replace(/\b\w/g, (letter) => letter.toUpperCase()));
}

export function countRenderedImageColors(render: ImageRender) {
  return countPixelColors(renderImage(render));
}

export function measureImageSource(bitmap: ImageBitmap): SourceMeasurement {
  const { height, width } = bitmap;
  if (width * height > MAX_SAMPLE_PIXEL_COUNT) {
    return { colorCount: Number.POSITIVE_INFINITY, height, pixelScale: 1, width };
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

// Rasterize the source and turn its colors into a canvas-ready puzzle definition.
export function createPuzzleFromImage(source: ImageImportSource, options: ImageImportOptions): PuzzleDefinition {
  const data = renderImage({ bitmap: source.bitmap, crop: options.crop, height: options.height, width: options.width });
  return createPuzzleFromPixelData(data, options);
}

/** Also describes the exact rendered crop so import controls can follow its available colors. */
export function createImageImportPreview(source: ImageImportSource, options: ImageImportOptions): ImageImportPreview {
  const data = renderImage({ bitmap: source.bitmap, crop: options.crop, height: options.height, width: options.width });

  return {
    detectedColorCount: countPixelColors(data),
    puzzle: createPuzzleFromPixelData(data, options),
  };
}

function createPuzzleFromPixelData(data: Uint8ClampedArray, options: ImageImportOptions) {
  const indexedPixels = createIndexedPixelData(data, options.paletteSize);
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
  // Preserve exact source colors until the requested palette is smaller than the source palette.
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

interface ImageRender {
  bitmap: ImageBitmap;
  crop?: ImageCrop;
  height: number;
  width: number;
}

function renderImage({ bitmap, crop, height, width }: ImageRender) {
  const rect = crop
    ? getImageCropRect(crop, bitmap, { height, width })
    : { height: bitmap.height, width: bitmap.width, x: 0, y: 0 };
  const sourceRatio = Math.max(rect.width / width, rect.height / height);
  const factorLimit = Math.min(MAX_SAMPLE_FACTOR, Math.floor(Math.sqrt(MAX_SAMPLE_PIXEL_COUNT / (width * height))));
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

// Median-cut quantization repeatedly splits the most varied, populous color bucket.
function createQuantizedPalette(colors: WeightedColor[], paletteSize: number) {
  const buckets: ColorBucket[] = [{ colors, population: sumPopulation(colors) }];

  while (buckets.length < paletteSize) {
    let splitIndex = -1;
    let splitScore = -1;

    for (let index = 0; index < buckets.length; index += 1) {
      const bucket = buckets[index];
      if (bucket.colors.length < 2) {
        continue;
      }

      const range = getColorRange(bucket.colors);
      const score = Math.max(range.red, range.green, range.blue) * bucket.population;
      if (score > splitScore) {
        splitIndex = index;
        splitScore = score;
      }
    }

    if (splitIndex < 0) {
      break;
    }

    // Favor buckets whose color range affects the largest number of pixels.
    const [bucket] = buckets.splice(splitIndex, 1);
    buckets.push(...splitBucket(bucket));
  }

  const sortedBuckets = buckets.toSorted((left, right) => right.population - left.population);
  const colorIndexes = new Map<number, number>();

  for (let paletteIndex = 0; paletteIndex < sortedBuckets.length; paletteIndex += 1) {
    for (const color of sortedBuckets[paletteIndex].colors) {
      colorIndexes.set(toColorKey(color.red, color.green, color.blue), paletteIndex);
    }
  }

  return {
    colorIndexes,
    colors: sortedBuckets.map(averageBucket),
  } satisfies QuantizedPalette;
}

function getColorRange(colors: WeightedColor[]) {
  let minimumRed = 255;
  let minimumGreen = 255;
  let minimumBlue = 255;
  let maximumRed = 0;
  let maximumGreen = 0;
  let maximumBlue = 0;

  for (const color of colors) {
    minimumRed = Math.min(minimumRed, color.red);
    minimumGreen = Math.min(minimumGreen, color.green);
    minimumBlue = Math.min(minimumBlue, color.blue);
    maximumRed = Math.max(maximumRed, color.red);
    maximumGreen = Math.max(maximumGreen, color.green);
    maximumBlue = Math.max(maximumBlue, color.blue);
  }

  return {
    blue: maximumBlue - minimumBlue,
    green: maximumGreen - minimumGreen,
    red: maximumRed - minimumRed,
  };
}

function splitBucket(bucket: ColorBucket): [ColorBucket, ColorBucket] {
  const range = getColorRange(bucket.colors);
  let channel: "blue" | "green" | "red" = "blue";
  if (range.red >= range.green && range.red >= range.blue) {
    channel = "red";
  } else if (range.green >= range.blue) {
    channel = "green";
  }

  // Split near the population midpoint while keeping at least one color on each side.
  const sortedColors = bucket.colors.toSorted((firstColor, secondColor) => firstColor[channel] - secondColor[channel]);
  const midpoint = bucket.population / 2;
  let population = sortedColors[0].count;
  let splitAt = 1;

  while (splitAt < sortedColors.length - 1 && population < midpoint) {
    population += sortedColors[splitAt].count;
    splitAt += 1;
  }

  const left = sortedColors.slice(0, splitAt);
  const right = sortedColors.slice(splitAt);
  return [
    { colors: left, population: sumPopulation(left) },
    { colors: right, population: sumPopulation(right) },
  ];
}

function averageBucket(bucket: ColorBucket): WeightedColor {
  let red = 0;
  let green = 0;
  let blue = 0;

  for (const color of bucket.colors) {
    red += color.red * color.count;
    green += color.green * color.count;
    blue += color.blue * color.count;
  }

  return {
    blue: Math.round(blue / bucket.population),
    count: bucket.population,
    green: Math.round(green / bucket.population),
    red: Math.round(red / bucket.population),
  };
}

// Cache each source color's nearest palette match while producing the row-major pixel array.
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

function sumPopulation(colors: WeightedColor[]) {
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
