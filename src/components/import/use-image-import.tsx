import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { evaluateImportedPuzzleAchievements } from "@/achievements/process-achievements";
import { checkAndShowAchievementUnlocks } from "@/achievements/show-achievement-toast";
import { trackCustomArtworkImported } from "@/analytics/posthog";
import { ImageImportDialog } from "@/components/import/image-import-dialog";
import {
  DEFAULT_IMPORT_CELL_COUNT,
  getDefaultGridSize,
  IMPORT_ACCEPT,
  isSourceImageSizeSupported,
  isSupportedImageFile,
  MAX_IMPORT_FILE_BYTES,
  measureImageSource,
  measureRenderedColors,
} from "@/image-import/import-image";
import { saveImportedPuzzle } from "@/levels/imported-levels";
import { tryCatch } from "@/lib/try-catch";
import { artworkQueryKeys } from "@/query/artwork-queries";
import { syncQueryKeys } from "@/query/sync-queries";
import type { ChangeEvent } from "react";
import type { PuzzleDefinition } from "@/coloring/types";
import type { ImageImportSource } from "@/image-import/import-image";

export function useImageImport() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const latestOpenRef = useRef(0);
  const [source, setSource] = useState<ImageImportSource | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (source) {
      return;
    }

    function paste(event: ClipboardEvent) {
      const [file] = Array.from(event.clipboardData?.files ?? []);
      if (file) {
        event.preventDefault();
        openImage(file);
      }
    }

    window.addEventListener("paste", paste);
    return () => window.removeEventListener("paste", paste);
  });

  function chooseImage() {
    fileInputRef.current?.click();
  }

  async function openImage(file: File) {
    latestOpenRef.current += 1;
    const openId = latestOpenRef.current;
    setError("");
    if (!isSupportedImageFile(file)) {
      return setError("Choose a PNG, JPG, or WebP image.");
    }
    if (file.size > MAX_IMPORT_FILE_BYTES) {
      return setError("Choose an image smaller than 12 MB.");
    }

    const bitmapResult = await tryCatch(createImageBitmap(file));
    if (openId !== latestOpenRef.current) {
      bitmapResult.data?.close();
      return;
    }
    if (bitmapResult.error) {
      return setError("That image couldn't be opened. Try a PNG, JPG, or WebP file.");
    }

    const bitmap = bitmapResult.data;
    if (!isSourceImageSizeSupported(bitmap.width, bitmap.height)) {
      bitmap.close();
      return setError("That image is too large to process. Choose one under 25 megapixels.");
    }

    try {
      const measurement = measureImageSource(bitmap);
      const defaultGridSize = getDefaultGridSize({ cellBudget: DEFAULT_IMPORT_CELL_COUNT, measurement });
      const renderedColors = measureRenderedColors({ bitmap, ...defaultGridSize });

      source?.bitmap.close();
      setSource({
        ...renderedColors,
        bitmap,
        colorCount: measurement.colorCount,
        defaultGridSize,
        fileName: file.name,
        height: bitmap.height,
        pixelScale: measurement.pixelScale,
        width: bitmap.width,
      });
    } catch {
      bitmap.close();
      setError("That image couldn't be processed. Try a smaller PNG, JPG, or WebP file.");
    }
  }

  async function selectImage(event: ChangeEvent<HTMLInputElement>) {
    const [file] = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (file) {
      await openImage(file);
    }
  }

  function closeImporter() {
    source?.bitmap.close();
    setSource(null);
  }

  async function openPuzzle(puzzle: PuzzleDefinition, speckCleanup: boolean) {
    const importSource = source;
    if (!importSource) {
      return setError("The image import expired. Choose the image again.");
    }

    setError("");
    const saveResult = await tryCatch(saveImportedPuzzle(puzzle));
    if (saveResult.error) {
      return setError("Your artwork couldn't be saved. Check browser storage and try again.");
    }

    queryClient.invalidateQueries({ queryKey: syncQueryKeys.all });
    checkAndShowAchievementUnlocks(evaluateImportedPuzzleAchievements);
    trackCustomArtworkImported({
      pixelScale: importSource.pixelScale,
      puzzle,
      sourceColorCount: importSource.colorCount,
      sourceHeight: importSource.height,
      sourceWidth: importSource.width,
      speckCleanup,
    });

    const filters = { queryKey: artworkQueryKeys.descriptions, refetchType: "none" as const };
    const invalidationResult = await tryCatch(queryClient.invalidateQueries(filters));
    if (invalidationResult.error) {
      return setError("Your artwork was saved, but the artwork list couldn't be refreshed. Try opening it again.");
    }

    const navigationResult = await tryCatch(navigate({ params: { levelId: puzzle.id }, to: "/play/$levelId" }));
    if (navigationResult.error) {
      return setError(
        "Your artwork was saved, but its board couldn't be opened. Try opening it from the artwork list."
      );
    }

    importSource.bitmap.close();
  }

  const input = (
    <input
      accept={IMPORT_ACCEPT}
      aria-label="Choose an image to import"
      className="sr-only"
      onChange={selectImage}
      ref={fileInputRef}
      type="file"
    />
  );

  const dialog = source ? (
    <ImageImportDialog onCancel={closeImporter} onConfirm={openPuzzle} saveError={error} source={source} />
  ) : null;

  return { chooseImage, dialog, error, input, openImage };
}
