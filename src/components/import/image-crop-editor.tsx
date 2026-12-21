import { useEffect, useId, useRef, useState } from "react";
import Rotate from "@/assets/icons/rotate.svg?react";
import { getCanvasContext, readThemeColor } from "@/coloring/pixel-raster";
import { Button } from "@/components/ui/button";
import {
  type CenterSnap,
  CROP_ASPECT_PRESETS,
  type CropRect,
  type CropSize,
  constrainImageCrop,
  DEFAULT_IMAGE_CROP,
  fitCropFrame,
  type ImageCrop,
  isSameAspect,
  MAX_IMAGE_CROP_ZOOM,
  MIN_IMAGE_CROP_ZOOM,
  moveImageCrop,
  snapImageCropCenter,
  zoomImageCrop,
} from "@/image-import/image-crop";
import { getCropCellSize, type ImageImportSource, planImportCrop } from "@/image-import/import-image";
import type { KeyboardEvent, PointerEvent } from "react";

const FRAME_PADDING = 26;
const KEYBOARD_STEP = 0.015;
const FAST_KEYBOARD_STEP = 0.06;
const KEYBOARD_ZOOM_STEP = 0.08;
const WHEEL_ZOOM_RATE = 0.0022;
const MIN_LATTICE_SPACING = 13;
const CENTER_SNAP_DISTANCE = 6;
const NO_CENTER_SNAP: CenterSnap = { x: false, y: false };
// basis-0 stops the canvas's intrinsic size from feeding back into the column height.
export const IMPORT_STAGE_CLASS =
  "min-h-[clamp(12rem,34svh,26rem)] shrink basis-0 grow overflow-hidden rounded-lg border border-border sm:min-h-56";
export const IMPORT_STAGE_FOOTER_CLASS = "min-h-11";

interface DragPoint {
  free: ImageCrop;
  pointerId: number;
  x: number;
  y: number;
}

export interface CropDraft {
  aspect: CropSize;
  crop: ImageCrop;
  grid: CropSize;
  original: boolean;
}

interface ImageCropEditorProps {
  grid: CropSize;
  initialAspect: CropSize;
  initialCrop: ImageCrop;
  initialOriginal: boolean;
  onDraftChange: (draft: CropDraft) => void;
  source: ImageImportSource;
}

export function ImageCropEditor({
  grid,
  initialAspect,
  initialCrop,
  initialOriginal,
  onDraftChange,
  source,
}: ImageCropEditorProps) {
  const animationFrameRef = useRef<number | undefined>(undefined);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dragRef = useRef<DragPoint | null>(null);
  const instructionsId = useId();
  const zoomId = useId();
  const wheelRef = useRef<(event: WheelEvent) => void>(() => undefined);
  const [aspect, setAspect] = useState(initialAspect);
  const [crop, setCrop] = useState(() => constrainImageCrop(initialCrop, source, initialAspect));
  const [cellSize] = useState(() => getCropCellSize({ crop: initialCrop, grid, source }));
  const [portrait, setPortrait] = useState(initialAspect.height > initialAspect.width);
  const cropRef = useRef(crop);
  const aspectRef = useRef(aspect);
  const [original, setOriginal] = useState(initialOriginal);
  const originalRef = useRef(original);
  const [frame, setFrame] = useState({ height: 0, width: 0 });
  const [centerSnap, setCenterSnap] = useState(NO_CENTER_SNAP);

  const originalAspect = { height: source.height / source.pixelScale, width: source.width / source.pixelScale };
  const constrainedCrop = constrainImageCrop(crop, source, aspect);
  const cropZoom = constrainedCrop.zoom;
  const cropZoomPercent = Math.round(cropZoom * 100);
  const plan = planImportCrop({ aspect, cellSize, crop: constrainedCrop, source });
  const resultHeight = plan.grid.height;
  const resultWidth = plan.grid.width;
  const rectHeight = plan.rect.height;
  const rectWidth = plan.rect.width;
  const rectX = plan.rect.x;
  const rectY = plan.rect.y;
  const frameHeight = frame.height;
  const frameWidth = frame.width;
  const snappedX = centerSnap.x;
  const snappedY = centerSnap.y;
  const presets = CROP_ASPECT_PRESETS.map((preset) =>
    portrait ? { height: preset.width, width: preset.height } : preset
  );

  useEffect(() => {
    canvasRef.current?.focus({ preventScroll: true });
    return () => {
      if (animationFrameRef.current !== undefined) {
        window.cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }

    const observer = new ResizeObserver(([entry]) => {
      setFrame({ height: entry.contentRect.height, width: entry.contentRect.width });
    });
    observer.observe(canvas);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!(canvas && frameWidth > 0 && frameHeight > 0)) {
      return;
    }

    renderCropPreview({
      canvas,
      centerSnap: { x: snappedX, y: snappedY },
      frame: { height: frameHeight, width: frameWidth },
      rect: { height: rectHeight, width: rectWidth, x: rectX, y: rectY },
      result: { height: resultHeight, width: resultWidth },
      source,
    });
  }, [
    frameHeight,
    frameWidth,
    rectHeight,
    rectWidth,
    rectX,
    rectY,
    resultHeight,
    resultWidth,
    snappedX,
    snappedY,
    source,
  ]);

  function scheduleCropRender() {
    if (animationFrameRef.current !== undefined) {
      return;
    }

    animationFrameRef.current = window.requestAnimationFrame(() => {
      animationFrameRef.current = undefined;
      setCrop(cropRef.current);
    });
  }

  function reportDraft(nextCrop: ImageCrop, nextAspect: CropSize) {
    const nextPlan = planImportCrop({ aspect: nextAspect, cellSize, crop: nextCrop, source });
    onDraftChange({ aspect: nextAspect, crop: nextCrop, grid: nextPlan.grid, original: originalRef.current });
  }

  function updateCrop(nextCrop: ImageCrop) {
    const next = constrainImageCrop(nextCrop, source, aspectRef.current);
    cropRef.current = next;
    reportDraft(next, aspectRef.current);
    setCrop(next);
  }

  function updateCropBeforeRender(nextCrop: ImageCrop) {
    cropRef.current = constrainImageCrop(nextCrop, source, aspectRef.current);
    reportDraft(cropRef.current, aspectRef.current);
    scheduleCropRender();
  }

  function updateShape(shape: { aspect: CropSize; original: boolean }) {
    aspectRef.current = shape.aspect;
    originalRef.current = shape.original;
    setAspect(shape.aspect);
    setOriginal(shape.original);
    updateCrop(cropRef.current);
  }

  function flipOrientation() {
    setPortrait(!portrait);
    const { height, width } = aspectRef.current;
    updateShape({ aspect: { height: width, width: height }, original: false });
  }

  function reset() {
    setPortrait(originalAspect.height > originalAspect.width);
    updateShape({ aspect: originalAspect, original: true });
    updateCrop(DEFAULT_IMAGE_CROP);
  }

  function zoomWithWheel(event: WheelEvent) {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }

    event.preventDefault();
    const bounds = canvas.getBoundingClientRect();
    const cropFrame = getStageCropFrame({ height: bounds.height, width: bounds.width }, plan.grid);
    if (cropFrame.width <= 0 || cropFrame.height <= 0) {
      return;
    }

    const anchor = {
      x: clamp01((event.clientX - bounds.left - cropFrame.x) / cropFrame.width),
      y: clamp01((event.clientY - bounds.top - cropFrame.y) / cropFrame.height),
    };

    updateCropBeforeRender(
      zoomImageCrop({
        anchor,
        crop: cropRef.current,
        output: aspectRef.current,
        source,
        zoom: cropRef.current.zoom * Math.exp(-event.deltaY * WHEEL_ZOOM_RATE),
      })
    );
  }

  useEffect(() => {
    wheelRef.current = zoomWithWheel;
  });

  // React's wheel listener is passive, so it cannot preventDefault.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }

    function handleWheel(event: WheelEvent) {
      wheelRef.current(event);
    }

    canvas.addEventListener("wheel", handleWheel, { passive: false });
    return () => canvas.removeEventListener("wheel", handleWheel);
  }, []);

  function startDrag(event: PointerEvent<HTMLCanvasElement>) {
    if (!(event.isPrimary && event.button === 0)) {
      return;
    }

    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { free: cropRef.current, pointerId: event.pointerId, x: event.clientX, y: event.clientY };
  }

  function drag(event: PointerEvent<HTMLCanvasElement>) {
    const previous = dragRef.current;
    if (!(previous && previous.pointerId === event.pointerId)) {
      return;
    }

    const cropFrame = getStageCropFrame(frame, plan.grid);
    if (cropFrame.width <= 0 || cropFrame.height <= 0) {
      return;
    }

    const free = moveImageCrop({
      crop: previous.free,
      movement: {
        x: -(event.clientX - previous.x) / cropFrame.width,
        y: -(event.clientY - previous.y) / cropFrame.height,
      },
      output: aspectRef.current,
      source,
    });
    dragRef.current = { ...previous, free, x: event.clientX, y: event.clientY };
    const snap = snapImageCropCenter({
      crop: free,
      output: aspectRef.current,
      source,
      tolerance: CENTER_SNAP_DISTANCE / cropFrame.width,
    });
    if (snap.snapped.x !== centerSnap.x || snap.snapped.y !== centerSnap.y) {
      setCenterSnap(snap.snapped);
    }
    updateCropBeforeRender(snap.crop);
  }

  function stopDrag(event: PointerEvent<HTMLCanvasElement>) {
    if (dragRef.current?.pointerId !== event.pointerId) {
      return;
    }

    dragRef.current = null;
    setCenterSnap(NO_CENTER_SNAP);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }

  function moveWithKeyboard(event: KeyboardEvent<HTMLCanvasElement>) {
    const step = event.shiftKey ? FAST_KEYBOARD_STEP : KEYBOARD_STEP;
    let movement: { x: number; y: number } | undefined;

    if (event.key === "ArrowLeft") {
      movement = { x: -step, y: 0 };
    } else if (event.key === "ArrowRight") {
      movement = { x: step, y: 0 };
    } else if (event.key === "ArrowUp") {
      movement = { x: 0, y: -step };
    } else if (event.key === "ArrowDown") {
      movement = { x: 0, y: step };
    }

    if (movement) {
      event.preventDefault();
      updateCrop(moveImageCrop({ crop: cropRef.current, movement, output: aspectRef.current, source }));
      return;
    }

    if (event.key === "+" || event.key === "=") {
      event.preventDefault();
      updateCrop({ ...cropRef.current, zoom: cropRef.current.zoom + KEYBOARD_ZOOM_STEP });
    } else if (event.key === "-" || event.key === "_") {
      event.preventDefault();
      updateCrop({ ...cropRef.current, zoom: cropRef.current.zoom - KEYBOARD_ZOOM_STEP });
    }
  }

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div className={`${IMPORT_STAGE_CLASS} bg-canvas`}>
        <canvas
          aria-describedby={instructionsId}
          aria-label="Image crop area"
          className="block size-full cursor-grab touch-none focus-visible:outline-2 focus-visible:outline-ring focus-visible:-outline-offset-2 active:cursor-grabbing"
          onKeyDown={moveWithKeyboard}
          onPointerCancel={stopDrag}
          onPointerDown={startDrag}
          onPointerMove={drag}
          onPointerUp={stopDrag}
          ref={canvasRef}
          tabIndex={0}
        />
        <p className="sr-only" id={instructionsId}>
          Drag to move, scroll to zoom, arrow keys to nudge.
        </p>
      </div>

      <div className={`${IMPORT_STAGE_FOOTER_CLASS} flex flex-wrap items-center justify-between gap-x-8 gap-y-2`}>
        <fieldset className="-ml-2 flex min-w-0 max-w-[calc(100%+0.5rem)] shrink-0 items-center overflow-x-auto">
          <legend className="sr-only">Crop shape</legend>
          <AspectButton
            label="Original"
            onClick={() => updateShape({ aspect: originalAspect, original: true })}
            pressed={original}
          />
          {presets.map((preset) => (
            <AspectButton
              key={`${preset.width}:${preset.height}`}
              label={`${preset.width}:${preset.height}`}
              onClick={() => updateShape({ aspect: preset, original: false })}
              pressed={!original && isSameAspect(aspect, preset)}
            />
          ))}
          <Button
            aria-label="Rotate crop shape"
            className="shrink-0"
            disabled={original}
            onClick={flipOrientation}
            size="compact"
            variant="ghost"
          >
            <Rotate className="block" height={24} width={24} />
          </Button>
        </fieldset>

        <div className="flex min-w-56 flex-1 items-center justify-end gap-3 text-sm">
          <label className="sr-only" htmlFor={zoomId}>
            Crop zoom
          </label>
          <input
            aria-valuetext={`${cropZoomPercent}% zoom, ${resultWidth} by ${resultHeight} cells`}
            className="h-6 min-w-20 flex-1 accent-primary"
            id={zoomId}
            max={MAX_IMAGE_CROP_ZOOM}
            min={MIN_IMAGE_CROP_ZOOM}
            onChange={(event) => updateCrop({ ...cropRef.current, zoom: event.target.valueAsNumber })}
            step="0.01"
            type="range"
            value={cropZoom}
          />
          <span aria-hidden="true" className="w-11 shrink-0 text-right text-muted-foreground tabular-nums">
            {cropZoomPercent}%
          </span>
          <Button className="-mr-3 shrink-0 px-2 text-xs" onClick={reset} variant="ghost">
            Reset
          </Button>
        </div>
      </div>
    </div>
  );
}

interface AspectButtonProps {
  label: string;
  onClick: () => void;
  pressed: boolean;
}

function AspectButton({ label, onClick, pressed }: AspectButtonProps) {
  return (
    <Button
      aria-pressed={pressed}
      className="shrink-0 px-2.5 text-sm tabular-nums hover:bg-transparent! aria-pressed:text-foreground aria-pressed:underline aria-pressed:decoration-primary aria-pressed:underline-offset-6"
      onClick={onClick}
      size="compact"
      variant="ghost"
    >
      {label}
    </Button>
  );
}

interface CropPreviewOptions {
  canvas: HTMLCanvasElement;
  centerSnap: CenterSnap;
  frame: CropSize;
  rect: CropRect;
  result: CropSize;
  source: ImageImportSource;
}

function renderCropPreview({ canvas, centerSnap, frame, rect: cropRect, result, source }: CropPreviewOptions) {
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

function getStageCropFrame(frame: CropSize, output: CropSize): CropRect {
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

function clamp01(value: number) {
  return Math.min(Math.max(value, 0), 1);
}
