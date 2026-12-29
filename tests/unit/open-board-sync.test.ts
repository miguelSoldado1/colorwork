import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { followStoredProgress } from "@/coloring/follow-stored-progress";
import { createPuzzleProgress } from "@/coloring/progress";
import { createProgressSaveController, loadPuzzleProgress, restorePuzzleProgress } from "@/coloring/progress-storage";
import { createPuzzleSignature } from "@/coloring/puzzle-signature";
import { findLevel, LEVELS } from "@/levels/level-catalog";
import { saveProgressWhenHidden } from "@/sync/save-progress-when-hidden";
import { syncProgress } from "@/sync/sync-progress";
import { MemoryProgressRepository } from "./helpers/memory-progress-repository";
import { MemoryProgressServer } from "./helpers/memory-progress-server";
import { stubBrowserPage } from "./helpers/stub-browser-page";
import type { PuzzleProgress } from "@/coloring/types";
import type { StoredProgressV1 } from "@/storage/colorwork-database";

const [puzzle] = LEVELS;

let page: ReturnType<typeof stubBrowserPage>;
let repository: MemoryProgressRepository;
let server: MemoryProgressServer;
let syncedAccountId: string | null;
let cleanups: Array<() => void>;

beforeEach(() => {
  repository = new MemoryProgressRepository();
  server = new MemoryProgressServer();
  syncedAccountId = null;
  page = stubBrowserPage(() => syncedAccountId);
  cleanups = [
    saveProgressWhenHidden({
      findSyncedPuzzle: findLevel,
      save: (progress) => server.save(progress),
      sync: () => sync(),
      userId: "player",
    }),
  ];
});

afterEach(() => {
  for (const cleanup of cleanups) {
    cleanup();
  }
  vi.unstubAllGlobals();
});

function record(cells: number[], attempt: number): StoredProgressV1 {
  const paintedCells = new Uint8Array(Math.ceil((puzzle.width * puzzle.height) / 8));
  for (const cell of cells) {
    paintedCells[Math.floor(cell / 8)] += 2 ** (cell % 8);
  }
  return {
    artworkId: puzzle.id,
    attempt,
    paintedCells,
    puzzleSignature: createPuzzleSignature(puzzle),
    updatedAt: 1000,
    version: 1,
  };
}

function store(cells: number[], attempt: number) {
  repository.values.set(puzzle.id, record(cells, attempt));
}

function paintOnServer(cells: number[], attempt: number) {
  const { artworkId, paintedCells, puzzleSignature } = record(cells, attempt);
  server.rows.set(puzzle.id, { artworkId, attempt, paintedCells, puzzleSignature, updatedAt: new Date(2000) });
}

async function sync() {
  await syncProgress({
    accountProgress: server.list(),
    firstSync: syncedAccountId === null,
    puzzles: [puzzle],
    repository,
    server,
  });
  syncedAccountId = "player";
}

async function openBoard() {
  const progress = (await loadPuzzleProgress(puzzle, repository)) ?? createPuzzleProgress(puzzle);
  const saver = createProgressSaveController({ onStatus: () => undefined, puzzle, repository });
  const stopFollowing = followStoredProgress({
    getProgress: () => progress,
    puzzle,
    replaceProgress: (next) => Object.assign(progress, next),
    repository,
    save: () => saver.schedule(progress, true),
  });
  cleanups.push(stopFollowing);
  await finishLoading();

  function paint(cell: number) {
    const colorIndex = puzzle.targetPixels[cell];
    progress.paintedPixels[cell] = colorIndex;
    progress.paintedByColor[colorIndex] += 1;
    progress.paintedCount += 1;
    saver.schedule(progress, false);
  }

  return { flush: () => saver.flush(false), paint, progress };
}

function finishLoading() {
  return new Promise((resolve) => setTimeout(resolve));
}

async function hidePage(board: Awaited<ReturnType<typeof openBoard>>) {
  await board.flush();
  page.hide();
}

function describeProgress(progress: PuzzleProgress | undefined) {
  const cells = Array.from(progress?.paintedPixels ?? []).flatMap((color, cell) => (color === 255 ? [] : [cell]));
  return { attempt: progress?.attempt, cells };
}

function expectEverywhere(board: { progress: PuzzleProgress }, expected: { attempt: number; cells: number[] }) {
  const row = server.rows.get(puzzle.id);
  const onServer = row && restorePuzzleProgress(puzzle, { ...row, updatedAt: 0, version: 1 });
  expect({
    board: describeProgress(board.progress),
    browser: describeProgress(restorePuzzleProgress(puzzle, repository.values.get(puzzle.id))),
    server: describeProgress(onServer),
  }).toEqual({ board: expected, browser: expected, server: expected });
}

describe("syncing with a board open", () => {
  it("keeps the account's painting when a guest who had started over signs in", async () => {
    store([0], 2);
    paintOnServer([1, 2], 1);
    const board = await openBoard();

    await sync();
    board.paint(4);
    await hidePage(board);

    expectEverywhere(board, { attempt: 1, cells: [0, 1, 2, 4] });
  });

  it("moves to a restart from another device and keeps what is painted after it", async () => {
    syncedAccountId = "player";
    store([0], 1);
    paintOnServer([1, 2], 2);
    const board = await openBoard();

    await sync();
    board.paint(4);
    await hidePage(board);

    expectEverywhere(board, { attempt: 2, cells: [1, 2, 4] });
  });

  it("shows cells from another device and keeps strokes that weren't saved yet", async () => {
    syncedAccountId = "player";
    store([0], 1);
    paintOnServer([1, 2], 1);
    const board = await openBoard();

    board.paint(4);
    await sync();
    await hidePage(board);

    expectEverywhere(board, { attempt: 1, cells: [0, 1, 2, 4] });
  });

  it("replaces a save with the old attempt that lands during the first sync", async () => {
    store([0], 2);
    paintOnServer([1, 2], 1);
    const board = await openBoard();
    const { get, put, update } = repository;
    let landOldSave = () => undefined as unknown;
    repository.put = (saved) => {
      repository.put = put;
      return new Promise((resolve) => {
        landOldSave = () => resolve(put.call(repository, saved));
      });
    };
    repository.update = async (artworkId, change) => {
      const updated = await update.call(repository, artworkId, change);
      repository.get = (id) => {
        landOldSave();
        repository.get = get;
        return get.call(repository, id);
      };
      repository.update = update;
      return updated;
    };

    board.paint(4);
    const flushed = board.flush();
    await sync();
    await flushed;
    await board.flush();
    await sync();

    expectEverywhere(board, { attempt: 1, cells: [0, 1, 2, 4] });
  });

  it("stores a restart from another tab again after this board's older save overwrote it", async () => {
    store([0], 1);
    const board = await openBoard();

    window.dispatchEvent(
      new CustomEvent("colorwork:progress-changed", {
        detail: { artworkId: puzzle.id, attemptChange: "restarted", record: record([], 2) },
      })
    );
    await board.flush();

    const stored = restorePuzzleProgress(puzzle, repository.values.get(puzzle.id));
    expect(describeProgress(stored)).toEqual({ attempt: 2, cells: [] });
  });

  it("keeps a guest's unsaved strokes when the account is on a later attempt", async () => {
    paintOnServer([1, 2], 3);
    const board = await openBoard();

    board.paint(4);
    await sync();
    await board.flush();
    await sync();

    expectEverywhere(board, { attempt: 3, cells: [1, 2, 4] });
  });
});
