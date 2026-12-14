import { type SyntheticEvent, useEffect, useRef, useState } from "react";
import Check from "@/assets/icons/check.svg?react";
import Settings from "@/assets/icons/settings.svg?react";
import Target from "@/assets/icons/target.svg?react";
import { downloadPuzzleModule } from "@/coloring/export-puzzle";
import { type CropSize, DEFAULT_IMAGE_CROP, type ImageCrop, isSameAspect } from "@/coloring/image-crop";
import {
  createImageImportPreview,
  createImportedPuzzleId,
  getImportName,
  type ImageImportSource,
} from "@/coloring/import-image";
import { AdvancedImportSettingsPanel, DEFAULT_ADVANCED_SETTINGS } from "@/components/import/advanced-import-settings";
import { type CropSettings, CropStep } from "@/components/import/crop-step";
import { GridSizeField } from "@/components/import/grid-size-field";
import { type CropDraft, IMPORT_STAGE_CLASS, IMPORT_STAGE_FOOTER_CLASS } from "@/components/import/image-crop-editor";
import { ImportDialogBody, ImportDialogFooter, ImportDialogHeader } from "@/components/import/import-dialog-layout";
import { ImportPreview } from "@/components/import/import-preview";
import { MIN_PALETTE_SIZE, PaletteSizeField } from "@/components/import/palette-size-field";
import { PaletteSwatches } from "@/components/import/palette-swatches";
import { Button } from "@/components/ui/button";
import { isDebugMode } from "@/debug/debug-mode";
import { constrainArtworkName, MAX_ARTWORK_NAME_LENGTH } from "@/levels/artwork-name";
import type { PuzzleDefinition } from "@/coloring/types";
import type { AdvancedImportSettings } from "@/components/import/advanced-import-settings";

const MAX_PALETTE_SIZE = 32;
const DEFAULT_PALETTE_SIZE = 16;

interface ImageImportDialogProps {
  onCancel: () => void;
  onConfirm: (puzzle: PuzzleDefinition, settings: AdvancedImportSettings) => Promise<void>;
  saveError?: string;
  source: ImageImportSource;
}

export function ImageImportDialog({ onCancel, onConfirm, saveError, source }: ImageImportDialogProps) {
  const cropTriggerRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState(() => getImportName(source.fileName));
  const [grid, setGrid] = useState<CropSize>(source.defaultGridSize);
  const [detectedColorCount, setDetectedColorCount] = useState(source.detectedColorCount);
  const [dimensionsLinked, setDimensionsLinked] = useState(true);
  const [editingCrop, setEditingCrop] = useState(false);
  const [showingAdvanced, setShowingAdvanced] = useState(false);
  const [advancedSettings, setAdvancedSettings] = useState(DEFAULT_ADVANCED_SETTINGS);
  const [puzzle, setPuzzle] = useState<PuzzleDefinition | null>(null);
  const [processingError, setProcessingError] = useState("");
  const [importing, setImporting] = useState(false);
  const [cropSettings, setCropSettings] = useState<CropSettings>(() => ({
    aspect: { height: source.height / source.pixelScale, width: source.width / source.pixelScale },
    original: true,
  }));
  const [requestedPaletteSize, setRequestedPaletteSize] = useState(
    source.detectedColorCount <= MAX_PALETTE_SIZE ? MAX_PALETTE_SIZE : DEFAULT_PALETTE_SIZE
  );

  const { height, width } = grid;
  const { crop } = cropSettings;
  const initialName = getImportName(source.fileName);
  const paletteMaximum = Math.min(MAX_PALETTE_SIZE, Math.max(MIN_PALETTE_SIZE, detectedColorCount));
  const paletteSize = Math.min(requestedPaletteSize, paletteMaximum);
  const previewCrop = getPreviewCrop({ crop, cropOriginal: cropSettings.original, grid, source });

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
        setProcessingError("");
      } catch (error) {
        setPuzzle(null);
        return setProcessingError(error instanceof Error ? error.message : "The image could not be processed.");
      }
    }, 80);

    return () => {
      window.clearTimeout(timeout);
    };
  }, [advancedSettings, previewCrop, height, initialName, requestedPaletteSize, source, width]);

  async function confirmPuzzle() {
    if (!puzzle) {
      return;
    }

    const finalName = constrainArtworkName(name);
    setImporting(true);

    await onConfirm({ ...puzzle, id: createImportedPuzzleId(finalName), name: finalName }, advancedSettings);
    setImporting(false);
  }

  function closeCropEditor() {
    setEditingCrop(false);
    window.requestAnimationFrame(() => cropTriggerRef.current?.focus());
  }

  function applyCrop(draft: CropDraft) {
    closeCropEditor();
    setGrid(draft.grid);
    setCropSettings({ aspect: draft.aspect, crop: draft.crop, original: draft.original });
  }

  function changeGrid(size: CropSize) {
    setGrid(size);
    if (!dimensionsLinked) {
      setCropSettings((settings) => ({ ...settings, aspect: size, original: false }));
    }
  }

  function downloadCurrentPuzzle() {
    if (puzzle) {
      downloadPuzzleModule({
        ...puzzle,
        name: constrainArtworkName(name),
      });
    }
  }

  function handleEscape(event: SyntheticEvent) {
    if (editingCrop) {
      event.preventDefault();
      return closeCropEditor();
    }
    if (showingAdvanced) {
      event.preventDefault();
      return setShowingAdvanced(false);
    }
    onCancel();
  }

  const paletteControls = (
    <>
      <PaletteSizeField
        detectedColorCount={detectedColorCount}
        max={paletteMaximum}
        onChange={setRequestedPaletteSize}
        value={paletteSize}
      />
      <PaletteSwatches palette={puzzle?.palette} />
    </>
  );

  return (
    <dialog
      aria-describedby="import-description"
      aria-labelledby="import-title"
      className="dialog-surface m-auto flex h-[calc(100svh-1rem)] max-h-none w-[min(56rem,calc(100%-1rem))] max-w-none flex-col rounded-xl border border-border bg-card p-0 text-card-foreground shadow-[0_32px_90px_-24px_rgba(0,0,0,0.85)] backdrop:bg-background/75 backdrop:backdrop-blur-sm sm:h-[min(44rem,calc(100svh-2rem))] sm:w-[min(56rem,calc(100%-2rem))]"
      onCancel={handleEscape}
      ref={dialogRef}
    >
      <ImportDialogHeader onCancel={onCancel} />

      {editingCrop ? (
        <CropStep grid={grid} onApply={applyCrop} onCancel={closeCropEditor} settings={cropSettings} source={source} />
      ) : (
        <>
          <ImportDialogBody className="h-full grid-rows-[auto_minmax(0,1fr)] sm:grid-cols-[minmax(0,1fr)_17rem] sm:grid-rows-none">
            <div className="flex min-w-0 flex-col gap-2 sm:gap-3">
              <div
                className={`${IMPORT_STAGE_CLASS} flex items-center justify-center bg-canvas p-4 max-sm:min-h-[25svh]`}
              >
                <ImportPreview error={processingError} puzzle={puzzle} />
              </div>
              <div className={`${IMPORT_STAGE_FOOTER_CLASS} flex flex-wrap items-center sm:-ml-3`}>
                <Button
                  className="grow whitespace-nowrap sm:grow-0"
                  onClick={() => setEditingCrop(true)}
                  ref={cropTriggerRef}
                  size="compact"
                  variant="ghost"
                >
                  <Target className="block shrink-0" height={24} width={24} />
                  {crop ? "Edit crop" : "Adjust crop"}
                </Button>
                <Button
                  aria-pressed={showingAdvanced}
                  className="grow whitespace-nowrap aria-pressed:border-primary/40 aria-pressed:bg-primary/16 aria-pressed:text-primary sm:grow-0"
                  onClick={() => setShowingAdvanced((showing) => !showing)}
                  size="compact"
                  variant="ghost"
                >
                  <Settings className="block shrink-0" height={24} width={24} />
                  Advanced
                </Button>
              </div>
            </div>

            <div
              className="-mb-4 flex min-h-0 flex-col gap-4 overflow-y-auto pb-4 sm:mb-0 sm:gap-5 sm:pb-0"
              hidden={showingAdvanced}
            >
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
                aspect={cropSettings.aspect}
                dimensionsLinked={dimensionsLinked}
                onChange={changeGrid}
                onToggleLink={() => setDimensionsLinked((linked) => !linked)}
                source={source}
                value={grid}
              />
              {paletteControls}
              <p className="mt-auto text-muted-foreground text-xs">
                {(width * height).toLocaleString()} cells · {source.fileName}
              </p>
            </div>

            <AdvancedImportSettingsPanel
              hidden={!showingAdvanced}
              onChange={setAdvancedSettings}
              settings={advancedSettings}
            >
              {paletteControls}
            </AdvancedImportSettingsPanel>
          </ImportDialogBody>

          <ImportDialogFooter>
            {saveError ? (
              <p className="self-center text-destructive text-xs max-sm:basis-full sm:mr-auto" role="alert">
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
          </ImportDialogFooter>
        </>
      )}
    </dialog>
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
