export const MIN_PALETTE_SIZE = 1;

interface PaletteSizeFieldProps {
  detectedColorCount: number;
  max: number;
  onChange: (size: number) => void;
  value: number;
}

export function PaletteSizeField({ detectedColorCount, max, onChange, value }: PaletteSizeFieldProps) {
  return (
    <label className="grid gap-2 text-sm">
      <span className="flex items-center justify-between gap-3 text-muted-foreground">
        <span>Palette colors</span>
        <strong className="text-foreground">{value}</strong>
      </span>
      <input
        aria-label="Palette colors"
        className="h-6 w-full accent-primary"
        disabled={max === MIN_PALETTE_SIZE}
        max={max}
        min={MIN_PALETTE_SIZE}
        onChange={(event) => onChange(event.target.valueAsNumber)}
        type="range"
        value={value}
      />
      <span className="text-muted-foreground text-xs max-sm:hidden">
        Detected {detectedColorCount.toLocaleString()} {detectedColorCount === 1 ? "color" : "colors"} in the current
        preview.
      </span>
    </label>
  );
}
