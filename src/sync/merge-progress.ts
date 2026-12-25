export interface SyncedProgress {
  attempt: number;
  paintedCells: Uint8Array;
  puzzleSignature: string;
  updatedAt: Date;
}

export function isBlankProgress({ paintedCells }: SyncedProgress) {
  return paintedCells.every((byte) => byte === 0);
}

export function mergeProgress(first: SyncedProgress, second: SyncedProgress): SyncedProgress {
  if (first.attempt !== second.attempt) {
    return first.attempt > second.attempt ? first : second;
  }

  return {
    attempt: first.attempt,
    paintedCells: first.paintedCells.map((byte, index) => byte | second.paintedCells[index]),
    puzzleSignature: first.puzzleSignature,
    updatedAt: first.updatedAt > second.updatedAt ? first.updatedAt : second.updatedAt,
  };
}
