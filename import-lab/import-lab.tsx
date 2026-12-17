import { useEffect, useRef, useState } from "react";
import { getCanvasContext, parseHexColor, writePaintedPixel } from "@/coloring/pixel-raster";
import { createFileSource, loadLabFixtures } from "./lab-fixtures";
import { LAB_PIPELINES, runLabPipelines } from "./lab-pipelines";
import type { PuzzleDefinition } from "@/coloring/types";
import type { LabResult, LabRun, LabSettings, LabSource } from "./lab-pipelines";

const CELL_BUDGETS = [2500, 5000, 10_000, 20_000, 65_536];
const PREVIEW_SIZE = 240;

export function ImportLab() {
  const [sources, setSources] = useState<LabSource[]>([]);
  const [settings, setSettings] = useState<LabSettings>({
    cellBudget: 10_000,
    nativeGrid: false,
    paletteSize: 16,
    suggestedPalette: true,
  });
  const [results, setResults] = useState(new Map<string, LabRun>());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    loadLabFixtures().then((fixtures) => {
      if (!cancelled) {
        setSources((current) => [...current, ...fixtures]);
        setLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let timer = 0;
    let index = 0;
    setResults(new Map());

    function processNext() {
      const source = sources[index];
      if (!source) {
        return;
      }
      index += 1;
      const result = runLabPipelines(source, settings);
      setResults((current) => new Map(current).set(source.id, result));
      timer = window.setTimeout(processNext, 0);
    }

    timer = window.setTimeout(processNext, 0);
    return () => window.clearTimeout(timer);
  }, [settings, sources]);

  useEffect(() => {
    function allowDrop(event: DragEvent) {
      event.preventDefault();
    }

    function dropFiles(event: DragEvent) {
      event.preventDefault();
      addFiles(event.dataTransfer?.files ?? []);
    }

    window.addEventListener("dragover", allowDrop);
    window.addEventListener("drop", dropFiles);
    return () => {
      window.removeEventListener("dragover", allowDrop);
      window.removeEventListener("drop", dropFiles);
    };
  });

  async function addFiles(files: Iterable<File>) {
    const added = await Promise.all(Array.from(files, (file) => createFileSource(file.name, file)));
    setSources((current) => [...added, ...current]);
  }

  return (
    <main className="min-h-dvh bg-background p-6 text-foreground">
      <header className="mb-6 flex flex-wrap items-end gap-6 border-border border-b pb-4">
        <div className="mr-auto">
          <h1 className="font-semibold text-lg">Import lab</h1>
          <p className="text-muted-foreground text-sm">
            Drop images anywhere, or keep them in <code>import-lab/fixtures/</code>. Error is mean OKLab ΔE ×100 against
            the averaged source.
          </p>
        </div>
        <label className="grid gap-1 text-muted-foreground text-xs">
          Cell budget
          <select
            className="h-9 rounded border border-border bg-card px-2 text-foreground text-sm"
            onChange={(event) => setSettings({ ...settings, cellBudget: Number(event.target.value) })}
            value={settings.cellBudget}
          >
            {CELL_BUDGETS.map((budget) => (
              <option key={budget} value={budget}>
                {budget.toLocaleString()}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-muted-foreground text-xs">
          Palette colors: {settings.suggestedPalette ? "suggested" : settings.paletteSize}
          <input
            disabled={settings.suggestedPalette}
            max={32}
            min={2}
            onChange={(event) => setSettings({ ...settings, paletteSize: event.target.valueAsNumber })}
            type="range"
            value={settings.paletteSize}
          />
        </label>
        <label className="flex h-9 items-center gap-2 text-muted-foreground text-sm">
          <input
            checked={settings.suggestedPalette}
            onChange={(event) => setSettings({ ...settings, suggestedPalette: event.target.checked })}
            type="checkbox"
          />
          Suggested colors
        </label>
        <label className="flex h-9 items-center gap-2 text-muted-foreground text-sm">
          <input
            checked={settings.nativeGrid}
            onChange={(event) => setSettings({ ...settings, nativeGrid: event.target.checked })}
            type="checkbox"
          />
          Native grid for pixel art
        </label>
        <label className="flex h-9 cursor-pointer items-center rounded border border-border px-3 text-muted-foreground text-sm hover:text-foreground">
          Add images
          <input
            accept="image/png,image/jpeg,image/webp"
            className="sr-only"
            multiple
            onChange={(event) => {
              addFiles(event.target.files ?? []);
              event.target.value = "";
            }}
            type="file"
          />
        </label>
      </header>

      {loading ? <p className="text-muted-foreground text-sm">Loading fixtures…</p> : null}

      <div className="grid gap-4">
        {sources.map((source) => (
          <LabRow key={source.id} run={results.get(source.id)} source={source} />
        ))}
      </div>
    </main>
  );
}

interface LabRowProps {
  run?: LabRun;
  source: LabSource;
}

function LabRow({ run, source }: LabRowProps) {
  let measured = "Measuring…";
  if (run) {
    const colors =
      Number.isFinite(run.colorCount) && run.colorCount <= 256 ? `${run.colorCount} colors` : "many colors";
    measured = `${run.pixelScale}× pixels · ${colors}`;
  }

  return (
    <section className="grid grid-cols-[repeat(4,240px)] gap-4 border-border border-b pb-4">
      <figure className="grid gap-1">
        <BitmapPreview bitmap={source.bitmap} />
        <figcaption className="text-xs">
          <span className="block truncate text-foreground">{source.name}</span>
          <span className="text-muted-foreground">
            {source.bitmap.width}×{source.bitmap.height} · {measured}
          </span>
        </figcaption>
      </figure>
      {LAB_PIPELINES.map((pipeline) => {
        const pipelineResult = run?.results[pipeline];
        return (
          <figure className="grid gap-1" key={pipeline}>
            {pipelineResult ? <PuzzlePreview puzzle={pipelineResult.puzzle} /> : <div className="size-60 bg-muted" />}
            <figcaption className="text-muted-foreground text-xs">
              <span className="block text-foreground">
                {pipeline}
                {pipelineResult ? ` · ${pipelineResult.note}` : ""}
              </span>
              {pipelineResult ? <ResultStats result={pipelineResult} /> : "Processing…"}
            </figcaption>
          </figure>
        );
      })}
    </section>
  );
}

function ResultStats({ result }: { result: LabResult }) {
  const singlePercent = (result.singleCells / result.puzzle.targetPixels.length) * 100;
  let match = "";
  if (result.matchesOriginal !== undefined) {
    match = result.matchesOriginal ? " · exact" : " · differs";
  }

  return (
    <span className="block tabular-nums">
      {result.puzzle.palette.length} colors · {result.singleCells.toLocaleString()} single ({singlePercent.toFixed(1)}%)
      · ΔE {result.colorError.toFixed(1)}
      {match} · {result.milliseconds.toFixed(0)} ms
    </span>
  );
}

function BitmapPreview({ bitmap }: { bitmap: ImageBitmap }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }
    const scale = Math.min(1, (PREVIEW_SIZE * 2) / Math.max(bitmap.width, bitmap.height));
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = getCanvasContext(canvas);
    context.imageSmoothingQuality = "high";
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  }, [bitmap]);

  return <canvas className="size-60 bg-canvas object-contain" ref={canvasRef} />;
}

function PuzzlePreview({ puzzle }: { puzzle: PuzzleDefinition }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }
    canvas.width = puzzle.width;
    canvas.height = puzzle.height;
    const context = getCanvasContext(canvas);
    const image = context.createImageData(puzzle.width, puzzle.height);
    const colors = puzzle.palette.map(parseHexColor);
    for (let index = 0; index < puzzle.targetPixels.length; index += 1) {
      writePaintedPixel(image.data, index, colors[puzzle.targetPixels[index]]);
    }
    context.putImageData(image, 0, 0);
  }, [puzzle]);

  return (
    <canvas
      className="size-60 bg-canvas object-contain [image-rendering:pixelated]"
      onClick={() => canvasRef.current?.requestFullscreen()}
      ref={canvasRef}
    />
  );
}
