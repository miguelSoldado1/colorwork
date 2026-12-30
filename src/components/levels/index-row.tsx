import { Link, useNavigate } from "@tanstack/react-router";
import { LevelPreview } from "@/components/levels/level-preview";
import type { LevelDescription } from "@/levels/describe-level";

export const INDEX_CARD = "min-w-0 divide-y divide-border overflow-hidden rounded-xl border border-border";

// Each row is its own grid, so the right-hand tracks are floored; sized to content they drift per row.
const INDEX_COLUMNS =
  "grid grid-cols-[3rem_minmax(0,1fr)_3.25rem_minmax(4.5rem,auto)] items-center gap-4 px-4 sm:gap-6 sm:px-6";

interface IndexColumnHeaderProps {
  counted?: boolean;
  label: string;
}

export function IndexColumnHeader({ counted, label }: IndexColumnHeaderProps) {
  return (
    <div aria-hidden className={`${INDEX_COLUMNS} bg-card/40 py-3 text-muted-foreground text-xs`}>
      <span className="col-span-2">{label}</span>
      <span>{counted ? "Play" : ""}</span>
      <span className="text-right">{counted ? "Pixels" : ""}</span>
    </div>
  );
}

interface IndexRowProps {
  level: LevelDescription;
  onSelect: (id: string) => void;
  selected: boolean;
}

export function IndexRow({ level, onSelect, selected }: IndexRowProps) {
  const navigate = useNavigate();

  const { completedColors, finished, isNew, paintedCount, puzzle, totalPixels } = level;

  return (
    <li
      className={`${INDEX_COLUMNS} relative transition-[background-color,opacity] duration-200 ease-out has-[button:hover]:bg-foreground/4 data-[selected=true]:bg-primary/8`}
      data-selected={selected}
    >
      <button
        aria-label={`${puzzle.name}${isNew ? ", new" : ""}${puzzle.artist ? `, artwork by ${puzzle.artist.name}` : ""}, ${puzzle.width} by ${puzzle.height} cells, ${completedColors} of ${puzzle.palette.length} colors finished, ${paintedCount} of ${totalPixels} pixels painted`}
        aria-pressed={selected}
        className="col-span-2 grid cursor-pointer grid-cols-subgrid items-center py-3.5 text-left after:absolute after:inset-0 focus-visible:outline-2 focus-visible:outline-ring focus-visible:-outline-offset-2"
        onClick={() => onSelect(puzzle.id)}
        onDoubleClick={() => navigate({ params: { levelId: puzzle.id }, to: "/play/$levelId" })}
        type="button"
      >
        <LevelPreview className="size-12 overflow-hidden rounded-[3px] bg-canvas" colored={finished} puzzle={puzzle} />

        <span className="flex min-w-0 flex-col items-start gap-1 sm:flex-row sm:items-center sm:gap-2">
          <span className="min-w-0 max-w-full truncate text-sm">{puzzle.name}</span>
          {isNew ? (
            <span className="shrink-0 rounded-[3px] border border-primary/30 bg-primary/10 py-0.75 pr-1 pl-1.5 text-[10px] text-primary uppercase leading-none tracking-[0.2em]">
              New
            </span>
          ) : null}
        </span>
      </button>

      {/* Positioned above the button's overlay. */}
      <Link
        className="relative flex min-h-11 cursor-pointer items-center gap-1.5 text-muted-foreground text-sm transition-colors duration-200 ease-out hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2"
        params={{ levelId: puzzle.id }}
        to="/play/$levelId"
      >
        Play<span className="sr-only"> {puzzle.name}</span>
        <span aria-hidden>→</span>
      </Link>

      <span
        aria-hidden
        className="text-right text-sm tabular-nums group-aria-busy:invisible data-[finished=true]:text-primary data-[started=false]:text-muted-foreground"
        data-finished={finished}
        data-started={level.started}
      >
        {paintedCount.toLocaleString()} / {totalPixels.toLocaleString()}
      </span>
    </li>
  );
}
