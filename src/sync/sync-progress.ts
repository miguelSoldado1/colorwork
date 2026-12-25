import { isProgressForPuzzle, updatePuzzleProgress } from "@/coloring/progress-storage";
import { createPuzzleSignature } from "@/coloring/puzzle-signature";
import { isBlankProgress, mergeProgress } from "./merge-progress";
import type { ProgressRepository } from "@/coloring/progress-storage";
import type { PuzzleDefinition } from "@/coloring/types";
import type { StoredProgressV1 } from "@/storage/colorwork-database";
import type { SyncedProgress } from "./merge-progress";

export interface ArtworkProgress extends SyncedProgress {
  artworkId: string;
}

interface ProgressSummary {
  artworkId: string;
  attempt: number;
  paintedCellsHash: string;
  puzzleSignature: string;
}

export interface ProgressServer {
  get: (artworkId: string) => Promise<ArtworkProgress | undefined>;
  list: () => Promise<ProgressSummary[]>;
  save: (progress: ArtworkProgress) => Promise<ArtworkProgress>;
}

interface SyncProgressOptions {
  firstSync: boolean;
  puzzles: readonly PuzzleDefinition[];
  repository: ProgressRepository;
  server: ProgressServer;
}

export async function syncProgress({ firstSync, puzzles, repository, server }: SyncProgressOptions) {
  const summaries = new Map((await server.list()).map((summary) => [summary.artworkId, summary]));

  async function syncPuzzle(puzzle: PuzzleDefinition) {
    const puzzleSignature = createPuzzleSignature(puzzle);
    const summary = summaries.get(puzzle.id);
    const remote = summary?.puzzleSignature === puzzleSignature ? summary : undefined;

    const accountAttempt = remote?.attempt ?? 1;

    const stored = toSyncedProgress(puzzle, await repository.get(puzzle.id));
    const local = firstSync && stored ? { ...stored, attempt: accountAttempt } : stored;
    const nothingPainted = !remote && local && isBlankProgress(local);

    if (firstSync || nothingPainted) {
      await adoptAttempt(puzzle.id, accountAttempt, repository);
    }
    if (nothingPainted) {
      return;
    }

    const latest = await exchangeWithServer({ artworkId: puzzle.id, local, remote, server });
    if (latest?.puzzleSignature === puzzleSignature) {
      await mergeIntoBrowser({ firstSync, incoming: latest, puzzle, repository });
    }
  }

  await Promise.all(puzzles.map(syncPuzzle));
}

interface ExchangeWithServerOptions {
  artworkId: string;
  local: SyncedProgress | undefined;
  remote: ProgressSummary | undefined;
  server: ProgressServer;
}

async function exchangeWithServer({ artworkId, local, remote, server }: ExchangeWithServerOptions) {
  const serverIsAhead = remote && (!local || local.attempt < remote.attempt);
  if (serverIsAhead) {
    return server.get(artworkId);
  }
  if (local && (await needsUpload(local, remote))) {
    return server.save({ artworkId, ...local });
  }
}

async function adoptAttempt(artworkId: string, attempt: number, repository: ProgressRepository) {
  await updatePuzzleProgress({
    artworkId,
    attemptChange: "renumbered",
    change: (record) => (record && record.attempt !== attempt ? { ...record, attempt } : undefined),
    repository,
  });
}

interface MergeIntoBrowserOptions {
  firstSync: boolean;
  incoming: SyncedProgress;
  puzzle: PuzzleDefinition;
  repository: ProgressRepository;
}

async function mergeIntoBrowser({ firstSync, incoming, puzzle, repository }: MergeIntoBrowserOptions) {
  await updatePuzzleProgress({
    artworkId: puzzle.id,
    attemptChange: firstSync ? "renumbered" : "restarted",
    change: (record) => {
      const stored = toSyncedProgress(puzzle, record);
      const local = firstSync && stored ? { ...stored, attempt: Math.max(stored.attempt, incoming.attempt) } : stored;
      const merged = local ? mergeProgress(local, incoming) : incoming;
      const sameCells = stored?.paintedCells.every((byte, index) => byte === merged.paintedCells[index]);
      if (sameCells && stored?.attempt === merged.attempt) {
        return;
      }

      const { attempt, paintedCells, puzzleSignature, updatedAt } = merged;
      return {
        artworkId: puzzle.id,
        attempt,
        paintedCells,
        puzzleSignature,
        updatedAt: updatedAt.getTime(),
        version: 1,
      };
    },
    repository,
  });
}

export function toSyncedProgress(
  puzzle: PuzzleDefinition,
  record: StoredProgressV1 | undefined
): SyncedProgress | undefined {
  if (!isProgressForPuzzle(puzzle, record)) {
    return;
  }

  return {
    attempt: record.attempt ?? 1,
    paintedCells: record.paintedCells,
    puzzleSignature: record.puzzleSignature,
    updatedAt: new Date(record.updatedAt),
  };
}

async function needsUpload(local: SyncedProgress, remote: ProgressSummary | undefined) {
  return local.attempt !== remote?.attempt || (await hashCells(local.paintedCells)) !== remote.paintedCellsHash;
}

async function hashCells(cells: Uint8Array) {
  const digest = await crypto.subtle.digest("SHA-256", new Uint8Array(cells));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}
