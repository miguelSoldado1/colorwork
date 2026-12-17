import { useEffect, useRef } from "react";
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
