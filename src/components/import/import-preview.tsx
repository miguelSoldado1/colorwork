import { useEffect, useRef } from "react";
import { getCanvasContext, parseHexColor, writePaintedPixel } from "@/coloring/pixel-raster";
import type { PuzzleDefinition } from "@/coloring/types";

interface ImportPreviewProps {
  error: string;
  puzzle: PuzzleDefinition | null;
}

export function ImportPreview({ error, puzzle }: ImportPreviewProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!(canvas && puzzle)) {
      return;
    }

    canvas.width = puzzle.width;
    canvas.height = puzzle.height;
    const context = getCanvasContext(canvas);
    const paletteRgba = puzzle.palette.map(parseHexColor);
    const image = context.createImageData(puzzle.width, puzzle.height);
    for (let pixelIndex = 0; pixelIndex < puzzle.targetPixels.length; pixelIndex += 1) {
      writePaintedPixel(image.data, pixelIndex, paletteRgba[puzzle.targetPixels[pixelIndex]]);
    }
    context.putImageData(image, 0, 0);
  }, [puzzle]);

  if (!puzzle) {
    return <p className="text-muted-foreground text-sm">{error || "Building preview…"}</p>;
  }

  return (
    <canvas
      aria-label="Processed pixel art preview"
      className="size-full object-contain [image-rendering:pixelated]"
      ref={canvasRef}
      role="img"
    />
  );
}
