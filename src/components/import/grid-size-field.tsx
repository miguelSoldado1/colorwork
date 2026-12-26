import { useEffect, useState } from "react";
import Link from "@/assets/icons/link.svg?react";
import Unlink from "@/assets/icons/unlink.svg?react";
import { Button } from "@/components/ui/button";
import { type CropSize, isSameAspect } from "@/image-import/image-crop";
import {
  getLargestGridSize,
  getMaximumImportGridSide,
  getRecommendedGridSize,
  type ImageImportSource,
} from "@/image-import/import-image";
import { MAX_IMPORT_GRID_SIDE } from "@/levels/import-limits";

const MIN_GRID_SIZE = 1;

interface GridSizeFieldProps {
  aspect: CropSize;
  dimensionsLinked: boolean;
  onChange: (size: CropSize) => void;
  onToggleLink: () => void;
  source: ImageImportSource;
  value: CropSize;
}

export function GridSizeField({ aspect, dimensionsLinked, onChange, onToggleLink, source, value }: GridSizeFieldProps) {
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
