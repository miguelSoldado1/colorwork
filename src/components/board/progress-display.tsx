import type { ProgressSummary } from "@/coloring/types";

interface ProgressDisplayProps {
  summary: ProgressSummary;
}

export function ProgressDisplay({ summary }: ProgressDisplayProps) {
  const ratio = summary.totalPixels === 0 ? 0 : summary.paintedCount / summary.totalPixels;
  const percent = summary.totalPixels === 0 ? 0 : Math.floor((summary.paintedCount * 100) / summary.totalPixels);
  const paintedCount = summary.paintedCount.toLocaleString();
  const totalPixels = summary.totalPixels.toLocaleString();

  return (
    <fieldset
      aria-label={`${paintedCount} of ${totalPixels} pixels painted`}
      className="flex min-w-0 items-center gap-3"
    >
      <div className="h-1 min-w-10 flex-1 overflow-hidden rounded-full bg-foreground/10">
        <div
          className="h-full rounded-full bg-primary transition-[width] duration-300 ease-out"
          style={{ width: `${ratio * 100}%` }}
        />
      </div>
      <span className="shrink-0 text-muted-foreground text-xs tabular-nums sm:hidden">{percent}%</span>
      <span className="hidden shrink-0 text-muted-foreground text-sm tabular-nums sm:inline">
        {paintedCount} / {totalPixels}
      </span>
    </fieldset>
  );
}
