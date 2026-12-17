import type { ColoringTool } from "@/coloring/types";

const TOOL_HINTS = {
  bucket: { hint: "Tap to fill connected cells", name: "Bucket fill" },
  pan: { hint: "Drag to move the artwork", name: "Pan" },
  pencil: { hint: "Drag over cells to paint. Pinch to get closer.", name: "Pencil" },
  picker: { hint: "Tap a cell to select its color", name: "Color picker" },
  "zoom-in": { hint: "Tap to zoom in, or pinch", name: "Zoom in" },
  "zoom-out": { hint: "Tap to zoom out, or pinch", name: "Zoom out" },
} satisfies Record<ColoringTool, { hint: string; name: string }>;

interface SelectedToolHintProps {
  tool: ColoringTool;
}

export function SelectedToolHint({ tool }: SelectedToolHintProps) {
  const { hint, name } = TOOL_HINTS[tool];

  return (
    <p className="truncate px-1 text-xs sm:flex sm:w-36 sm:flex-col sm:gap-1 sm:whitespace-normal">
      <span>
        {name}
        <span className="sm:hidden">:</span>
      </span>{" "}
      <span className="text-muted-foreground">{hint}</span>
    </p>
  );
}
