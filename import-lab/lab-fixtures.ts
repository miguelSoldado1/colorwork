import { getCanvasContext, parseHexColor, writePaintedPixel } from "@/coloring/pixel-raster";
import { LEVELS } from "@/levels/level-catalog";
import type { PuzzleDefinition } from "@/coloring/types";
import type { LabSource } from "./lab-pipelines";

const PIXEL_ART_IDS = ["boo", "rabbit-cultist", "sky-farm"];
const UPSCALE = 8;
const JPEG_QUALITY = 0.85;
const LOCAL_IMAGE_PATTERN = /\.(?:png|jpe?g|webp)$/i;

const localImages = import.meta.glob<string>("./fixtures/*", { eager: true, import: "default", query: "?url" });

export async function loadLabFixtures() {
  const pixelArt = await Promise.all(
    LEVELS.filter((level) => PIXEL_ART_IDS.includes(level.id)).map((level) => createPixelArtFixtures(level))
  );
  const local = await Promise.all(
    Object.entries(localImages)
      .filter(([path]) => LOCAL_IMAGE_PATTERN.test(path))
      .map(async ([path, url]) => {
        const blob = await (await fetch(url)).blob();
        return createFileSource(path.split("/").at(-1) ?? path, blob);
      })
  );
  return [...local, ...pixelArt.flat()];
}

export async function createFileSource(name: string, blob: Blob): Promise<LabSource> {
  return { bitmap: await createImageBitmap(blob), group: "file", id: `${name}-${crypto.randomUUID()}`, name };
}

async function createPixelArtFixtures(puzzle: PuzzleDefinition): Promise<LabSource[]> {
  const native = renderNative(puzzle);
  const sharp = scaleCanvas(native, false);
  const soft = scaleCanvas(native, true);
  const jpeg = await new Promise<Blob | null>((resolve) => sharp.toBlob(resolve, "image/jpeg", JPEG_QUALITY));
  const sources: [string, ImageBitmapSource][] = [
    [`${UPSCALE}× PNG`, sharp],
    [`${UPSCALE}× JPEG`, jpeg ?? sharp],
    [`${UPSCALE}× smoothed`, soft],
  ];

  return Promise.all(
    sources.map(async ([variant, image]) => ({
      bitmap: await createImageBitmap(image),
      group: "pixel-art" as const,
      id: `${puzzle.id}-${variant}`,
      name: `${puzzle.name} · ${variant}`,
      original: puzzle,
    }))
  );
}

function renderNative(puzzle: PuzzleDefinition) {
  const canvas = document.createElement("canvas");
  canvas.width = puzzle.width;
  canvas.height = puzzle.height;
  const context = getCanvasContext(canvas);
  const image = context.createImageData(puzzle.width, puzzle.height);
  const colors = puzzle.palette.map(parseHexColor);
  for (let index = 0; index < puzzle.targetPixels.length; index += 1) {
    writePaintedPixel(image.data, index, colors[puzzle.targetPixels[index]]);
  }
  context.putImageData(image, 0, 0);
  return canvas;
}

function scaleCanvas(source: HTMLCanvasElement, smooth: boolean) {
  const canvas = document.createElement("canvas");
  canvas.width = source.width * UPSCALE;
  canvas.height = source.height * UPSCALE;
  const context = getCanvasContext(canvas);
  context.imageSmoothingEnabled = smooth;
  context.imageSmoothingQuality = "high";
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas;
}
