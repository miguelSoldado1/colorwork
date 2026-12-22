import { useEffect, useId, useRef, useState } from "react";
import Rotate from "@/assets/icons/rotate.svg?react";
import { getStageCropFrame, renderCropPreview } from "@/components/import/crop-stage-render";
import { Button } from "@/components/ui/button";
import {
  type CenterSnap,
  CROP_ASPECT_PRESETS,
  type CropSize,
  constrainImageCrop,
  DEFAULT_IMAGE_CROP,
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

const KEYBOARD_STEP = 0.015;
const FAST_KEYBOARD_STEP = 0.06;
const KEYBOARD_ZOOM_STEP = 0.08;
const WHEEL_ZOOM_RATE = 0.0022;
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
    if (!(canvas && frame.width > 0 && frame.height > 0)) {
      return;
    }

    renderCropPreview({ canvas, centerSnap, frame, rect: plan.rect, result: plan.grid, source });
  }, [centerSnap, frame, plan, source]);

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
    setCenterSnap((current) => (current.x === snap.snapped.x && current.y === snap.snapped.y ? current : snap.snapped));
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
        <fieldset className="-ml-2 flex min-w-0 max-w-[calc(100%+0.5rem)] shrink-0 items-center overflow-x-auto overflow-y-hidden">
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
            className="shrink-0 focus-visible:-outline-offset-2!"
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
      className="shrink-0 px-2.5 text-sm tabular-nums hover:bg-transparent! focus-visible:-outline-offset-2! aria-pressed:text-foreground aria-pressed:underline aria-pressed:decoration-primary aria-pressed:underline-offset-6"
      onClick={onClick}
      size="compact"
      variant="ghost"
    >
      {label}
    </Button>
  );
}

function clamp01(value: number) {
  return Math.min(Math.max(value, 0), 1);
}
