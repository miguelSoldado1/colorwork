import { PaletteSwatches } from "@/components/import/palette-swatches";
import { Button } from "@/components/ui/button";
import type { ImageImportOptions } from "@/coloring/import-image";

export type AdvancedImportSettings = Required<Pick<ImageImportOptions, "contrast" | "saturation" | "speckCleanup">>;

export const DEFAULT_ADVANCED_SETTINGS: AdvancedImportSettings = { contrast: 1, saturation: 1, speckCleanup: false };

interface AdvancedImportSettingsPanelProps {
  hidden: boolean;
  onChange: (settings: AdvancedImportSettings) => void;
  palette?: readonly string[];
  pixelArt: boolean;
  settings: AdvancedImportSettings;
}

export function AdvancedImportSettingsPanel({
  hidden,
  onChange,
  palette,
  pixelArt,
  settings,
}: AdvancedImportSettingsPanelProps) {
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
