import { ArtworkCredit } from "@/components/artwork/artwork-credit";
import { BoardHeader, BoardHeading, BoardShell, BoardTitle, BoardTitleRow } from "@/components/board/board-shell";
import type { PuzzleDefinition } from "@/coloring/types";

export function ArtworkLoading() {
  return (
    <main className="grid h-svh place-items-center p-5 text-foreground">
      <p className="text-muted-foreground text-sm" role="status">
        Loading artwork…
      </p>
    </main>
  );
}

interface ArtworkLoadErrorProps {
  detail?: string;
  onRetry: () => void;
  puzzle?: PuzzleDefinition;
}

export function ArtworkLoadError({ detail, onRetry, puzzle }: ArtworkLoadErrorProps) {
  return (
    <BoardShell>
      <BoardHeader>
        <BoardHeading>
          <BoardTitleRow>
            <BoardTitle>{puzzle?.name ?? "Saved artwork"}</BoardTitle>
          </BoardTitleRow>
          <ArtworkCredit artist={puzzle?.artist} />
        </BoardHeading>
      </BoardHeader>
      <div className="grid min-h-0 place-items-center" role="alert">
        <div className="max-w-sm text-center">
          <h2 className="font-semibold text-lg">Couldn&apos;t load this artwork</h2>
          <p className="mt-2 text-muted-foreground text-sm">{detail ?? "Your stored progress couldn't be opened."}</p>
          <button
            className="mt-4 min-h-11 rounded-md border border-border px-4 text-sm transition-colors hover:bg-foreground/4 focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2"
            onClick={onRetry}
            type="button"
          >
            Try again
          </button>
        </div>
      </div>
    </BoardShell>
  );
}
