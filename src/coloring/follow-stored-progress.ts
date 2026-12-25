import { combinePuzzleProgress } from "./progress";
import { loadPuzzleProgress, restorePuzzleProgress, subscribeToStoredProgress } from "./progress-storage";
import type { ProgressRepository, StoredProgressEvent } from "./progress-storage";
import type { PuzzleDefinition, PuzzleProgress } from "./types";

interface FollowStoredProgressOptions {
  getProgress: () => PuzzleProgress | undefined;
  puzzle: PuzzleDefinition;
  replaceProgress: (progress: PuzzleProgress) => void;
  repository: ProgressRepository;
  save: () => void;
}

export function followStoredProgress({
  getProgress,
  puzzle,
  replaceProgress,
  repository,
  save,
}: FollowStoredProgressOptions) {
  let following = true;

  function receive(stored: PuzzleProgress | undefined, attemptChange: StoredProgressEvent["attemptChange"]) {
    const progress = getProgress();
    if (!(stored && progress) || isSameProgress(progress, stored)) {
      return;
    }

    const next = resolveProgress({ attemptChange, progress, stored });
    if (next !== progress) {
      replaceProgress(next);
    }

    const olderSaveMayOverwriteStored = attemptChange !== undefined;
    const boardDiffersFromStored = !isSameProgress(next, stored);
    if (olderSaveMayOverwriteStored || boardDiffersFromStored) {
      save();
    }
  }

  const unsubscribe = subscribeToStoredProgress(({ artworkId, attemptChange, record }) => {
    if (artworkId === puzzle.id) {
      receive(restorePuzzleProgress(puzzle, record), attemptChange);
    }
  });

  async function applyChangesMissedWhileLoading() {
    const stored = await loadPuzzleProgress(puzzle, repository);
    const progress = getProgress();
    if (!(following && stored && progress)) {
      return;
    }

    if (stored.attempt === progress.attempt) {
      receive(stored, undefined);
    } else {
      replaceProgress(stored);
    }
  }
  applyChangesMissedWhileLoading().catch(() => undefined);

  return () => {
    following = false;
    unsubscribe();
  };
}

interface ResolveProgressOptions {
  attemptChange: StoredProgressEvent["attemptChange"];
  progress: PuzzleProgress;
  stored: PuzzleProgress;
}

function resolveProgress({ attemptChange, progress, stored }: ResolveProgressOptions) {
  const sameAttempt = attemptChange === "renumbered" || stored.attempt === progress.attempt;
  if (sameAttempt) {
    return combinePuzzleProgress(progress, stored);
  }

  const restartedElsewhere = attemptChange === "restarted" && stored.attempt > progress.attempt;
  return restartedElsewhere ? stored : progress;
}

function isSameProgress(first: PuzzleProgress, second: PuzzleProgress) {
  return (
    first.attempt === second.attempt &&
    first.paintedCount === second.paintedCount &&
    first.paintedPixels.every((colorIndex, pixelIndex) => colorIndex === second.paintedPixels[pixelIndex])
  );
}
