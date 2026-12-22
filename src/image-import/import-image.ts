import { createSimplifiedPuzzleId } from "@/coloring/export-puzzle";
import { getCanvasContext, readThemeColor } from "@/coloring/pixel-raster";
import { constrainArtworkName } from "@/levels/artwork-name";
import { type CropRect, type CropSize, getImageCropRect, type ImageCrop } from "./image-crop";
import { countDistinctColors, greatestCommonDivisor, measurePixelArt, resampleBlocks } from "./image-resample";
import { countPixelColors, createIndexedPixelData, suggestPaletteSize } from "./quantize-colors";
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

const PIXEL_ART_COLOR_LIMIT = 256;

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
  const randomBytes = crypto.getRandomValues(new Uint8Array(6));
  const suffix = Array.from(randomBytes, (byte) => byte.toString(16).padStart(2, "0")).join("");

  return `${createSimplifiedPuzzleId(name)}-${suffix}`;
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
