import { subscribeBeforeProgressSave } from "@/coloring/progress-storage";
import { isBlankProgress } from "./merge-progress";
import { toSyncedProgress } from "./sync-progress";
import { loadSyncedAccountId } from "./synced-account";
import type { PuzzleDefinition } from "@/coloring/types";
import type { ArtworkProgress } from "./sync-progress";

interface SaveWhenHiddenOptions {
  findSyncedPuzzle: (artworkId: string) => PuzzleDefinition | undefined;
  save: (progress: ArtworkProgress) => Promise<unknown>;
  sync: () => Promise<unknown>;
  userId: string;
}

export function saveProgressWhenHidden({ findSyncedPuzzle, save, sync, userId }: SaveWhenHiddenOptions) {
  const unsent = new Map<string, ArtworkProgress>();

  function sendWhenHidden() {
    if (document.visibilityState !== "hidden") {
      return;
    }

    for (const progress of unsent.values()) {
      const wasRestarted = isBlankProgress(progress);
      const request = wasRestarted ? sync() : save(progress);
      request.catch(() => undefined);
    }

    unsent.clear();
  }

  const unsubscribe = subscribeBeforeProgressSave((record) => {
    const puzzle = findSyncedPuzzle(record.artworkId);
    const progress = puzzle && toSyncedProgress(puzzle, record);
    const attemptMatchesAccount = loadSyncedAccountId() === userId;
    if (!(progress && attemptMatchesAccount)) {
      return;
    }

    unsent.set(record.artworkId, { artworkId: record.artworkId, ...progress });
    sendWhenHidden();
  });
  document.addEventListener("visibilitychange", sendWhenHidden);

  return () => {
    document.removeEventListener("visibilitychange", sendWhenHidden);
    unsubscribe();
  };
}
