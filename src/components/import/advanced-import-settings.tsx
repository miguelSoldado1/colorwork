import { Button } from "@/components/ui/button";
import type { ReactNode } from "react";
import type { ImageImportOptions } from "@/coloring/import-image";

export type AdvancedImportSettings = Required<Pick<ImageImportOptions, "contrast" | "saturation" | "speckCleanup">>;

export const DEFAULT_ADVANCED_SETTINGS: AdvancedImportSettings = { contrast: 1, saturation: 1, speckCleanup: false };

interface AdvancedImportSettingsPanelProps {
  children: ReactNode;
  hidden: boolean;
  onChange: (settings: AdvancedImportSettings) => void;
  settings: AdvancedImportSettings;
}

export function AdvancedImportSettingsPanel({
  children,
  hidden,
  onChange,
  settings,
}: AdvancedImportSettingsPanelProps) {
  const unchanged =
    settings.contrast === DEFAULT_ADVANCED_SETTINGS.contrast &&
    settings.saturation === DEFAULT_ADVANCED_SETTINGS.saturation &&
    settings.speckCleanup === DEFAULT_ADVANCED_SETTINGS.speckCleanup;

  return (
    <div
      className="-mx-4 -mb-4 flex min-h-0 flex-col gap-4 overflow-y-auto px-4 pb-4 sm:-mt-4 sm:gap-5 sm:pt-4"
      hidden={hidden}
    >
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-muted-foreground text-sm">Advanced settings</h3>
        <Button
          className="-my-3 -mr-3"
          disabled={unchanged}
          onClick={() => onChange(DEFAULT_ADVANCED_SETTINGS)}
          size="compact"
          variant="ghost"
        >
          Reset
        </Button>
      </div>

      <label className="flex cursor-pointer gap-3 text-sm">
        <input
          checked={settings.speckCleanup}
          className="mt-0.5 size-4 shrink-0 accent-primary"
          onChange={(event) => onChange({ ...settings, speckCleanup: event.target.checked })}
          type="checkbox"
        />
        <span className="grid gap-1">
          <span>Clean up specks</span>
          <span className="text-muted-foreground text-xs max-sm:hidden">
            Merges lone cells into the colors around them, so there are fewer single cells to paint.
          </span>
        </span>
      </label>

      <AdjustmentSlider
        label="Contrast"
        max={1.5}
        min={0.5}
        onChange={(contrast) => onChange({ ...settings, contrast })}
        value={settings.contrast}
      />
      <AdjustmentSlider
        label="Saturation"
        max={2}
        min={0}
        onChange={(saturation) => onChange({ ...settings, saturation })}
        value={settings.saturation}
      />

      {children}
    </div>
  );
}

interface AdjustmentSliderProps {
  label: string;
  max: number;
  min: number;
  onChange: (value: number) => void;
  value: number;
}

function AdjustmentSlider({ label, max, min, onChange, value }: AdjustmentSliderProps) {
  return (
    <label className="grid gap-2 text-sm">
      <span className="flex items-center justify-between gap-3 text-muted-foreground">
        <span>{label}</span>
        <strong className="text-foreground tabular-nums">{value.toFixed(2)}×</strong>
      </span>
      <input
        className="h-6 w-full accent-primary"
        max={max}
        min={min}
        onChange={(event) => onChange(event.target.valueAsNumber)}
        step={0.05}
        type="range"
        value={value}
      />
    </label>
  );
}
