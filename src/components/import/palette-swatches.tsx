interface PaletteSwatchesProps {
  palette?: readonly string[];
}

export function PaletteSwatches({ palette }: PaletteSwatchesProps) {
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
