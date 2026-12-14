import { useEffect, useRef, useState } from "react";
import Check from "@/assets/icons/check.svg?react";
import Close from "@/assets/icons/close.svg?react";
import Link from "@/assets/icons/link.svg?react";
import Settings from "@/assets/icons/settings.svg?react";
import Target from "@/assets/icons/target.svg?react";
import Unlink from "@/assets/icons/unlink.svg?react";
import { downloadPuzzleModule } from "@/coloring/export-puzzle";
import { type CropSize, DEFAULT_IMAGE_CROP, type ImageCrop, isSameAspect } from "@/coloring/image-crop";
import {
  createImageImportPreview,
  createImportedPuzzleId,
  getImportName,
  getLargestGridSize,
  getMaximumImportGridSide,
  getRecommendedGridSize,
  type ImageImportOptions,
  type ImageImportSource,
  isPixelArtSource,
  MAX_IMPORT_GRID_SIDE,
} from "@/coloring/import-image";
import {
  type CropDraft,
  IMPORT_STAGE_CLASS,
  IMPORT_STAGE_FOOTER_CLASS,
  ImageCropEditor,
} from "@/components/import/image-crop-editor";
import { Button } from "@/components/ui/button";
import { isDebugMode } from "@/debug/debug-mode";
import { constrainArtworkName, MAX_ARTWORK_NAME_LENGTH } from "@/levels/artwork-name";
import type { PuzzleDefinition } from "@/coloring/types";

const MIN_GRID_SIZE = 1;
const MIN_PALETTE_SIZE = 1;
const MAX_PALETTE_SIZE = 32;
const DEFAULT_PALETTE_SIZE = 16;
const DEFAULT_ADVANCED_SETTINGS: AdvancedImportSettings = { contrast: 1, saturation: 1, speckCleanup: false };

type AdvancedImportSettings = Required<Pick<ImageImportOptions, "contrast" | "saturation" | "speckCleanup">>;

interface ImageImportDialogProps {
  onCancel: () => void;
  onConfirm: (puzzle: PuzzleDefinition) => Promise<void>;
  saveError?: string;
  source: ImageImportSource;
}

export function ImageImportDialog({ onCancel, onConfirm, saveError, source }: ImageImportDialogProps) {
  const cropDraftRef = useRef<CropDraft>(undefined);
  const cropTriggerRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const previewRef = useRef<HTMLCanvasElement>(null);
  const [name, setName] = useState(() => getImportName(source.fileName));
  const [width, setWidth] = useState(source.defaultGridSize.width);
  const [height, setHeight] = useState(source.defaultGridSize.height);
  const [detectedColorCount, setDetectedColorCount] = useState(source.detectedColorCount);
  const [requestedPaletteSize, setRequestedPaletteSize] = useState(
    source.detectedColorCount <= MAX_PALETTE_SIZE ? MAX_PALETTE_SIZE : DEFAULT_PALETTE_SIZE
  );
  const [crop, setCrop] = useState<ImageCrop>();
  const [cropAspect, setCropAspect] = useState<CropSize>(() => ({
    height: source.height / source.pixelScale,
    width: source.width / source.pixelScale,
  }));
  const [cropOriginal, setCropOriginal] = useState(true);
  const [cropDraft, setCropDraft] = useState<CropDraft>();
  const [dimensionsLinked, setDimensionsLinked] = useState(true);
  const [editingCrop, setEditingCrop] = useState(false);
  const [showingAdvanced, setShowingAdvanced] = useState(false);
  const [advancedSettings, setAdvancedSettings] = useState(DEFAULT_ADVANCED_SETTINGS);
  const [puzzle, setPuzzle] = useState<PuzzleDefinition | null>(null);
  const [processingError, setProcessingError] = useState("");
  const [importing, setImporting] = useState(false);

  const initialName = getImportName(source.fileName);
  const paletteMaximum = Math.min(MAX_PALETTE_SIZE, Math.max(MIN_PALETTE_SIZE, detectedColorCount));
  const paletteSize = Math.min(requestedPaletteSize, paletteMaximum);
  const resultGrid = cropDraft?.grid ?? { height, width };
  const previewCrop = getPreviewCrop({ crop, cropOriginal, grid: { height, width }, source });

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) {
      return;
    }

    if (!dialog.open) {
      dialog.showModal();
    }

    return () => {
      if (dialog.open) {
        dialog.close();
      }
    };
  }, []);

  useEffect(() => {
    setPuzzle(null);
    setProcessingError("");

    const timeout = window.setTimeout(() => {
      try {
        const preview = createImageImportPreview(source, {
          ...advancedSettings,
          crop: previewCrop,
          height,
          name: initialName,
          paletteSize: requestedPaletteSize,
          width,
        });
        setDetectedColorCount(preview.detectedColorCount);
        setPuzzle(preview.puzzle);
      } catch (error) {
        return setProcessingError(error instanceof Error ? error.message : "The image could not be processed.");
      }
    }, 80);

    return () => {
      window.clearTimeout(timeout);
    };
  }, [advancedSettings, previewCrop, height, initialName, requestedPaletteSize, source, width]);

  useEffect(() => {
    if (editingCrop) {
      return;
    }

    const canvas = previewRef.current;
    if (!(canvas && puzzle)) {
      return;
    }

    canvas.width = puzzle.width;
    canvas.height = puzzle.height;
    const context = canvas.getContext("2d");
    if (!context) {
      return;
    }

    const image = context.createImageData(puzzle.width, puzzle.height);
    for (let pixelIndex = 0; pixelIndex < puzzle.targetPixels.length; pixelIndex += 1) {
      const color = puzzle.palette[puzzle.targetPixels[pixelIndex]];
      const dataIndex = pixelIndex * 4;
      image.data[dataIndex] = Number.parseInt(color.slice(1, 3), 16);
      image.data[dataIndex + 1] = Number.parseInt(color.slice(3, 5), 16);
      image.data[dataIndex + 2] = Number.parseInt(color.slice(5, 7), 16);
      image.data[dataIndex + 3] = 255;
    }
    context.putImageData(image, 0, 0);
  }, [editingCrop, puzzle]);

  async function confirmPuzzle() {
    if (!puzzle) {
      return;
    }

    const finalName = constrainArtworkName(name);
    setImporting(true);
    await onConfirm({
      ...puzzle,
      id: createImportedPuzzleId(finalName),
      name: finalName,
    });

    setImporting(false);
  }

  function closeCropEditor() {
    setEditingCrop(false);
    window.requestAnimationFrame(() => cropTriggerRef.current?.focus());
  }

  function openCropEditor() {
    cropDraftRef.current = undefined;
    setCropDraft(undefined);
    setEditingCrop(true);
  }

  function changeCropDraft(draft: CropDraft) {
    cropDraftRef.current = draft;
    setCropDraft(draft);
  }

  function applyCrop() {
    closeCropEditor();
    const draft = cropDraftRef.current;
    if (!draft) {
      return;
    }

    setPuzzle(null);
    setProcessingError("");
    setWidth(draft.grid.width);
    setHeight(draft.grid.height);
    setCropAspect(draft.aspect);
    setCropOriginal(draft.original);
    setCrop(draft.crop);
  }

  function downloadCurrentPuzzle() {
    if (puzzle) {
      downloadPuzzleModule({
        ...puzzle,
        name: constrainArtworkName(name),
      });
    }
  }

  return (
    <dialog
      aria-describedby="import-description"
      aria-labelledby="import-title"
      className="dialog-surface m-auto flex h-[min(44rem,calc(100svh-2rem))] w-[min(56rem,calc(100%-2rem))] flex-col rounded-xl border border-border bg-card p-0 text-card-foreground shadow-[0_32px_90px_-24px_rgba(0,0,0,0.85)] backdrop:bg-background/75 backdrop:backdrop-blur-sm"
      onCancel={(event) => {
        if (editingCrop) {
          event.preventDefault();
          closeCropEditor();
          return;
        }
        if (showingAdvanced) {
          event.preventDefault();
          setShowingAdvanced(false);
          return;
        }
        onCancel();
      }}
      ref={dialogRef}
    >
      <div className="shrink-0 border-border border-b px-5 py-4 sm:px-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[10px] text-muted-foreground uppercase tracking-[0.2em]">New artwork</p>
            <h2 className="mt-1 text-2xl" id="import-title">
              Tune your pixel grid
            </h2>
            <p className="text-muted-foreground text-xs" id="import-description">
              Processed in this browser. Your image and progress stay on this device.
            </p>
          </div>
          <Button aria-label="Cancel image import" className="shrink-0" onClick={onCancel} size="icon" variant="ghost">
            <Close height={24} width={24} />
          </Button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto sm:overflow-hidden">
        <div className={`grid gap-6 p-5 sm:h-full sm:p-6 ${editingCrop ? "" : "sm:grid-cols-[minmax(0,1fr)_17rem]"}`}>
          {editingCrop ? (
            <ImageCropEditor
              grid={{ height, width }}
              initialAspect={cropAspect}
              initialCrop={crop ?? DEFAULT_IMAGE_CROP}
              initialOriginal={cropOriginal}
              onDraftChange={changeCropDraft}
              source={source}
            />
          ) : (
            <>
              <div className="flex min-w-0 flex-col gap-3">
                <div className={`${IMPORT_STAGE_CLASS} flex items-center justify-center bg-canvas p-4`}>
                  {puzzle ? (
                    <canvas
                      aria-label="Processed pixel art preview"
                      className="size-full object-contain [image-rendering:pixelated]"
                      ref={previewRef}
                      role="img"
                    />
                  ) : (
                    <p className="text-muted-foreground text-sm">{processingError || "Building preview…"}</p>
                  )}
                </div>
                <div className={`${IMPORT_STAGE_FOOTER_CLASS} flex flex-wrap items-center sm:-ml-3`}>
                  <Button
                    className="grow whitespace-nowrap sm:grow-0"
                    onClick={openCropEditor}
                    ref={cropTriggerRef}
                    size="compact"
                    variant="ghost"
                  >
                    <Target className="block shrink-0" height={24} width={24} />
                    {crop ? "Edit crop" : "Adjust crop"}
                  </Button>
                  <Button
                    aria-pressed={showingAdvanced}
                    className="grow whitespace-nowrap aria-pressed:bg-foreground/6 aria-pressed:text-foreground sm:grow-0"
                    onClick={() => setShowingAdvanced((showing) => !showing)}
                    size="compact"
                    variant="ghost"
                  >
                    <Settings className="block shrink-0" height={24} width={24} />
                    Advanced
                  </Button>
                </div>
              </div>

              <div className="flex flex-col gap-5 sm:min-h-0 sm:overflow-y-auto" hidden={showingAdvanced}>
                <label className="grid gap-2 text-sm">
                  <span className="text-muted-foreground">Artwork name</span>
                  <input
                    className="h-11 rounded-md border border-input bg-background px-3 text-foreground outline-none transition focus:border-ring focus:ring-2 focus:ring-ring/25"
                    maxLength={MAX_ARTWORK_NAME_LENGTH}
                    onChange={(event) => setName(event.target.value)}
                    value={name}
                  />
                </label>

                <GridSizeField
                  aspect={cropAspect}
                  dimensionsLinked={dimensionsLinked}
                  onChange={(size) => {
                    setWidth(size.width);
                    setHeight(size.height);
                    if (!dimensionsLinked) {
                      setCropAspect(size);
                      setCropOriginal(false);
                    }
                  }}
                  onToggleLink={() => setDimensionsLinked((linked) => !linked)}
                  source={source}
                  value={{ height, width }}
                />

                <label className="grid gap-2 text-sm">
                  <span className="flex items-center justify-between gap-3 text-muted-foreground">
                    <span>Palette colors</span>
                    <strong className="text-foreground">{paletteSize}</strong>
                  </span>
                  <input
                    aria-label="Palette colors"
                    className="h-6 w-full accent-primary"
                    disabled={paletteMaximum === MIN_PALETTE_SIZE}
                    max={paletteMaximum}
                    min={MIN_PALETTE_SIZE}
                    onChange={(event) => setRequestedPaletteSize(event.target.valueAsNumber)}
                    type="range"
                    value={paletteSize}
                  />
                  <span className="text-muted-foreground text-xs">
                    Detected {detectedColorCount.toLocaleString()} {detectedColorCount === 1 ? "color" : "colors"} in
                    the current preview.
                  </span>
                </label>

                <PaletteSwatches palette={puzzle?.palette} />

                <p className="mt-auto text-muted-foreground text-xs">
                  {(width * height).toLocaleString()} cells · {source.fileName}
                </p>
              </div>

              <AdvancedSettings
                hidden={!showingAdvanced}
                onChange={setAdvancedSettings}
                palette={puzzle?.palette}
                pixelArt={isPixelArtSource(source)}
                settings={advancedSettings}
              />
            </>
          )}
        </div>
      </div>

      <div className="flex shrink-0 flex-col-reverse gap-3 border-border border-t px-5 py-4 sm:flex-row sm:justify-end sm:px-6">
        {editingCrop ? (
          <>
            <p className="self-center text-muted-foreground text-xs tabular-nums sm:mr-auto">
              Result{" "}
              <strong className="font-medium text-foreground">
                {resultGrid.width} × {resultGrid.height} cells
              </strong>
            </p>
            <Button onClick={closeCropEditor} variant="ghost">
              Cancel
            </Button>
            <Button onClick={applyCrop} variant="primary">
              <Check className="block shrink-0" height={24} width={24} />
              Apply crop
            </Button>
          </>
        ) : (
          <>
            {saveError ? (
              <p className="self-center text-destructive text-xs sm:mr-auto" role="alert">
                {saveError}
              </p>
            ) : null}
            {isDebugMode ? (
              <Button className="sm:mr-auto" disabled={!puzzle} onClick={downloadCurrentPuzzle} variant="outline">
                Download .ts module
              </Button>
            ) : null}
            <Button onClick={onCancel} variant="ghost">
              Cancel
            </Button>
            <Button disabled={!puzzle || importing} onClick={confirmPuzzle} variant="primary">
              <Check className="block shrink-0" height={24} width={24} />
              Import artwork
            </Button>
          </>
        )}
      </div>
    </dialog>
  );
}

interface AdvancedSettingsProps {
  hidden: boolean;
  onChange: (settings: AdvancedImportSettings) => void;
  palette?: readonly string[];
  pixelArt: boolean;
  settings: AdvancedImportSettings;
}

function AdvancedSettings({ hidden, onChange, palette, pixelArt, settings }: AdvancedSettingsProps) {
  const unchanged =
    settings.contrast === DEFAULT_ADVANCED_SETTINGS.contrast &&
    settings.saturation === DEFAULT_ADVANCED_SETTINGS.saturation &&
    settings.speckCleanup === DEFAULT_ADVANCED_SETTINGS.speckCleanup;

  return (
    <div className="flex flex-col gap-5 sm:-m-4 sm:min-h-0 sm:overflow-y-auto sm:p-4" hidden={hidden}>
      <div className="grid gap-1">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-muted-foreground text-sm">Advanced settings</h3>
          <Button
            className="-my-3 -mr-3"
            disabled={pixelArt || unchanged}
            onClick={() => onChange(DEFAULT_ADVANCED_SETTINGS)}
            size="compact"
            variant="ghost"
          >
            Reset
          </Button>
        </div>
        {pixelArt ? (
          <p className="text-muted-foreground text-xs">Pixel art keeps every cell and color as drawn.</p>
        ) : null}
      </div>

      <label className={`flex gap-3 text-sm ${pixelArt ? "" : "cursor-pointer"}`}>
        <input
          checked={settings.speckCleanup && !pixelArt}
          className="mt-0.5 size-4 shrink-0 accent-primary"
          disabled={pixelArt}
          onChange={(event) => onChange({ ...settings, speckCleanup: event.target.checked })}
          type="checkbox"
        />
        <span className="grid gap-1">
          <span>Clean up specks</span>
          <span className="text-muted-foreground text-xs">
            Merges lone cells into the colors around them, so there are fewer single cells to paint.
          </span>
        </span>
      </label>

      <AdjustmentSlider
        disabled={pixelArt}
        label="Contrast"
        max={1.5}
        min={0.5}
        onChange={(contrast) => onChange({ ...settings, contrast })}
        value={settings.contrast}
      />
      <AdjustmentSlider
        disabled={pixelArt}
        label="Saturation"
        max={2}
        min={0}
        onChange={(saturation) => onChange({ ...settings, saturation })}
        value={settings.saturation}
      />

      <PaletteSwatches palette={palette} />
    </div>
  );
}

function PaletteSwatches({ palette }: { palette?: readonly string[] }) {
  return (
    <div>
      <p className="mb-2 text-muted-foreground text-sm">Palette {palette ? `(${palette.length})` : ""}</p>
      <div className="flex min-h-8 flex-wrap gap-1.5">
        {palette?.map((color) => (
          <span
            className="size-7 rounded-sm border border-foreground/15 shadow-inner"
            key={color}
            style={{ backgroundColor: color }}
            title={color}
          />
        ))}
      </div>
    </div>
  );
}

interface AdjustmentSliderProps {
  disabled: boolean;
  label: string;
  max: number;
  min: number;
  onChange: (value: number) => void;
  value: number;
}

function AdjustmentSlider({ disabled, label, max, min, onChange, value }: AdjustmentSliderProps) {
  return (
    <label className="grid gap-2 text-sm">
      <span className="flex items-center justify-between gap-3 text-muted-foreground">
        <span>{label}</span>
        <strong className="text-foreground tabular-nums">{disabled ? "1.00" : value.toFixed(2)}×</strong>
      </span>
      <input
        className="h-6 w-full accent-primary"
        disabled={disabled}
        max={max}
        min={min}
        onChange={(event) => onChange(event.target.valueAsNumber)}
        step={0.05}
        type="range"
        value={disabled ? 1 : value}
      />
    </label>
  );
}

interface PreviewCropOptions {
  crop?: ImageCrop;
  cropOriginal: boolean;
  grid: CropSize;
  source: ImageImportSource;
}

function getPreviewCrop({ crop, cropOriginal, grid, source }: PreviewCropOptions) {
  if (crop || cropOriginal || isSameAspect(grid, source)) {
    return crop;
  }

  return DEFAULT_IMAGE_CROP;
}

interface GridSizeFieldProps {
  aspect: CropSize;
  dimensionsLinked: boolean;
  onChange: (size: { height: number; width: number }) => void;
  onToggleLink: () => void;
  source: ImageImportSource;
  value: { height: number; width: number };
}

function GridSizeField({ aspect, dimensionsLinked, onChange, onToggleLink, source, value }: GridSizeFieldProps) {
  const artWidth = source.width / source.pixelScale;
  const artHeight = source.height / source.pixelScale;
  const largestSize =
    dimensionsLinked && isSameAspect(aspect, { height: artHeight, width: artWidth })
      ? getRecommendedGridSize(artWidth, artHeight)
      : getLargestGridSize(value.width, value.height);

  function updateWidth(nextWidth: number) {
    const safeWidth = clampGridSize(nextWidth);
    if (dimensionsLinked) {
      return onChange(
        getRecommendedGridSize(
          safeWidth,
          Math.max(MIN_GRID_SIZE, Math.round((safeWidth / aspect.width) * aspect.height))
        )
      );
    }

    onChange({ height: Math.min(value.height, getMaximumImportGridSide(safeWidth)), width: safeWidth });
  }

  function updateHeight(nextHeight: number) {
    const safeHeight = clampGridSize(nextHeight);
    if (dimensionsLinked) {
      return onChange(
        getRecommendedGridSize(
          Math.max(MIN_GRID_SIZE, Math.round((safeHeight / aspect.height) * aspect.width)),
          safeHeight
        )
      );
    }

    onChange({ height: safeHeight, width: Math.min(value.width, getMaximumImportGridSide(safeHeight)) });
  }

  return (
    <fieldset>
      <legend className="mb-2 text-muted-foreground text-sm">Grid size</legend>
      <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2">
        <NumberField
          label="Width"
          max={MAX_IMPORT_GRID_SIDE}
          min={MIN_GRID_SIZE}
          onChange={updateWidth}
          value={value.width}
        />
        <Button
          aria-label={dimensionsLinked ? "Unlock aspect ratio" : "Lock aspect ratio"}
          aria-pressed={dimensionsLinked}
          className="mb-0.5"
          onClick={onToggleLink}
          size="icon"
          variant="ghost"
        >
          {dimensionsLinked ? <Link height={24} width={24} /> : <Unlink height={24} width={24} />}
        </Button>
        <NumberField
          label="Height"
          max={MAX_IMPORT_GRID_SIDE}
          min={MIN_GRID_SIZE}
          onChange={updateHeight}
          value={value.height}
        />
      </div>
      <p className="mt-2 grid gap-1 text-muted-foreground text-xs">
        <span>
          Source: {source.width} × {source.height}px
        </span>
        <span>
          Max: {largestSize.width} × {largestSize.height}px
        </span>
      </p>
    </fieldset>
  );
}

interface NumberFieldProps {
  label: string;
  max: number;
  min: number;
  onChange: (value: number) => void;
  value: number;
}

function NumberField({ label, max, min, onChange, value }: NumberFieldProps) {
  const [draft, setDraft] = useState(String(value));

  useEffect(() => {
    setDraft(String(value));
  }, [value]);

  return (
    <label className="grid gap-1.5 text-muted-foreground text-xs">
      {label}
      <input
        className="h-10 min-w-0 rounded-md border border-input bg-background px-2.5 text-center text-foreground outline-none transition focus:border-ring focus:ring-2 focus:ring-ring/25"
        max={max}
        min={min}
        onBlur={() => {
          const parsedValue = parseNumberDraft(draft);
          if (parsedValue === undefined) {
            return setDraft(String(value));
          }

          onChange(parsedValue);
        }}
        onChange={(event) => {
          const nextDraft = event.target.value;
          setDraft(nextDraft);

          const parsedValue = parseNumberDraft(nextDraft);
          if (parsedValue !== undefined) {
            onChange(parsedValue);
          }
        }}
        type="number"
        value={draft}
      />
    </label>
  );
}

function parseNumberDraft(draft: string) {
  if (draft.trim() === "") {
    return;
  }

  const parsedValue = Number(draft);
  return Number.isFinite(parsedValue) ? parsedValue : undefined;
}

function clampGridSize(value: number) {
  if (!Number.isFinite(value)) {
    return MIN_GRID_SIZE;
  }
  return Math.min(MAX_IMPORT_GRID_SIDE, Math.max(MIN_GRID_SIZE, Math.round(value)));
}
