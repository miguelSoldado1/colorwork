import { getCanvasContext, readThemeColor } from "@/coloring/pixel-raster";
import { type CenterSnap, type CropRect, type CropSize, fitCropFrame } from "@/image-import/image-crop";
import type { ImageImportSource } from "@/image-import/import-image";

const FRAME_PADDING = 26;
const MIN_LATTICE_SPACING = 13;

interface CropPreviewOptions {
  canvas: HTMLCanvasElement;
  centerSnap: CenterSnap;
  frame: CropSize;
  rect: CropRect;
  result: CropSize;
  source: ImageImportSource;
}

export function renderCropPreview({ canvas, centerSnap, frame, rect: cropRect, result, source }: CropPreviewOptions) {
  const dpr = window.devicePixelRatio || 1;
  const pixelWidth = Math.round(frame.width * dpr);
  const pixelHeight = Math.round(frame.height * dpr);
  if (canvas.width !== pixelWidth) {
    canvas.width = pixelWidth;
  }
  if (canvas.height !== pixelHeight) {
    canvas.height = pixelHeight;
  }

  const context = getCanvasContext(canvas, { alpha: false });
  context.setTransform(dpr, 0, 0, dpr, 0, 0);
  const canvasColor = readThemeColor(canvas, "--color-canvas");
  context.fillStyle = canvasColor;
  context.fillRect(0, 0, frame.width, frame.height);

  const cropFrame = getStageCropFrame(frame, result);
  const scale = cropFrame.width / cropRect.width;
  context.imageSmoothingEnabled = scale < 1;
  context.drawImage(
    source.bitmap,
    cropFrame.x - cropRect.x * scale,
    cropFrame.y - cropRect.y * scale,
    source.width * scale,
    source.height * scale
  );

  drawCropMask(context, { canvasColor, cropFrame, frame });
  drawCellLattice(context, {
    foregroundColor: readThemeColor(canvas, "--color-foreground"),
    frame: cropFrame,
    output: result,
  });
  drawCenterGuides(context, {
    center: {
      x: cropFrame.x + (source.width / 2 - cropRect.x) * scale,
      y: cropFrame.y + (source.height / 2 - cropRect.y) * scale,
    },
    centerSnap,
    foregroundColor: readThemeColor(canvas, "--color-foreground"),
    frame: cropFrame,
  });
  drawCropFrame(context, {
    foregroundColor: readThemeColor(canvas, "--color-foreground"),
    frame: cropFrame,
    markColor: readThemeColor(canvas, "--color-canvas-edge"),
  });
}

export function getStageCropFrame(frame: CropSize, output: CropSize): CropRect {
  const available = {
    height: Math.max(1, frame.height - FRAME_PADDING * 2),
    width: Math.max(1, frame.width - FRAME_PADDING * 2),
  };
  const size = fitCropFrame(output, available);
  return {
    ...size,
    x: (frame.width - size.width) / 2,
    y: (frame.height - size.height) / 2,
  };
}

interface CropMaskOptions {
  canvasColor: string;
  cropFrame: CropRect;
  frame: CropSize;
}

function drawCropMask(context: CanvasRenderingContext2D, { canvasColor, cropFrame, frame }: CropMaskOptions) {
  context.save();
  context.fillStyle = canvasColor;
  context.globalAlpha = 0.88;
  context.fillRect(0, 0, frame.width, cropFrame.y);
  context.fillRect(0, cropFrame.y + cropFrame.height, frame.width, frame.height - cropFrame.y - cropFrame.height);
  context.fillRect(0, cropFrame.y, cropFrame.x, cropFrame.height);
  context.fillRect(
    cropFrame.x + cropFrame.width,
    cropFrame.y,
    frame.width - cropFrame.x - cropFrame.width,
    cropFrame.height
  );
  context.restore();
}

interface CellLatticeOptions {
  foregroundColor: string;
  frame: CropRect;
  output: CropSize;
}

function drawCellLattice(context: CanvasRenderingContext2D, { foregroundColor, frame, output }: CellLatticeOptions) {
  const spacingX = frame.width / output.width;
  const spacingY = frame.height / output.height;
  if (spacingX < MIN_LATTICE_SPACING || spacingY < MIN_LATTICE_SPACING) {
    return;
  }

  context.save();
  context.beginPath();
  for (let column = 1; column < output.width; column += 1) {
    const x = Math.round(frame.x + column * spacingX) + 0.5;
    context.moveTo(x, frame.y);
    context.lineTo(x, frame.y + frame.height);
  }
  for (let row = 1; row < output.height; row += 1) {
    const y = Math.round(frame.y + row * spacingY) + 0.5;
    context.moveTo(frame.x, y);
    context.lineTo(frame.x + frame.width, y);
  }
  context.globalAlpha = 0.13;
  context.lineWidth = 1;
  context.strokeStyle = foregroundColor;
  context.stroke();
  context.restore();
}

interface CenterGuideOptions {
  center: { x: number; y: number };
  centerSnap: CenterSnap;
  foregroundColor: string;
  frame: CropRect;
}

function drawCenterGuides(
  context: CanvasRenderingContext2D,
  { center, centerSnap, foregroundColor, frame }: CenterGuideOptions
) {
  if (!(centerSnap.x || centerSnap.y)) {
    return;
  }

  context.save();
  context.beginPath();
  if (centerSnap.x) {
    const x = Math.round(center.x) + 0.5;
    context.moveTo(x, frame.y);
    context.lineTo(x, frame.y + frame.height);
  }
  if (centerSnap.y) {
    const y = Math.round(center.y) + 0.5;
    context.moveTo(frame.x, y);
    context.lineTo(frame.x + frame.width, y);
  }
  context.globalAlpha = 0.3;
  context.lineWidth = 1;
  context.strokeStyle = foregroundColor;
  context.stroke();
  context.restore();
}

interface CropFrameOptions {
  foregroundColor: string;
  frame: CropRect;
  markColor: string;
}

function drawCropFrame(context: CanvasRenderingContext2D, { foregroundColor, frame, markColor }: CropFrameOptions) {
  const right = frame.x + frame.width;
  const bottom = frame.y + frame.height;

  context.save();
  context.lineWidth = 1;
  context.strokeStyle = foregroundColor;
  context.globalAlpha = 0.3;
  context.strokeRect(frame.x + 0.5, frame.y + 0.5, Math.max(0, frame.width - 1), Math.max(0, frame.height - 1));

  const gap = 5;
  const length = Math.min(12, Math.max(6, Math.min(frame.width, frame.height) * 0.06));
  context.strokeStyle = markColor;
  context.globalAlpha = 1;
  context.beginPath();
  for (const x of [frame.x, right]) {
    const alignedX = Math.round(x) + 0.5;
    context.moveTo(alignedX, frame.y - gap);
    context.lineTo(alignedX, frame.y - gap - length);
    context.moveTo(alignedX, bottom + gap);
    context.lineTo(alignedX, bottom + gap + length);
  }
  for (const y of [frame.y, bottom]) {
    const alignedY = Math.round(y) + 0.5;
    context.moveTo(frame.x - gap, alignedY);
    context.lineTo(frame.x - gap - length, alignedY);
    context.moveTo(right + gap, alignedY);
    context.lineTo(right + gap + length, alignedY);
  }
  context.stroke();
  context.restore();
}
