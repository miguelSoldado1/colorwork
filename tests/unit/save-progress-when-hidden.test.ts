import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createPuzzleProgress } from "@/coloring/progress";
import { savePuzzleProgress } from "@/coloring/progress-storage";
import { LEVELS } from "@/levels/level-catalog";
import { saveProgressWhenHidden } from "@/sync/save-progress-when-hidden";
import { MemoryProgressRepository } from "./helpers/memory-progress-repository";
import { stubBrowserPage } from "./helpers/stub-browser-page";
import type { ArtworkProgress } from "@/sync/sync-progress";

const [puzzle] = LEVELS;
const syncedImport = { ...puzzle, id: "synced-import" };
const unsyncedImport = { ...puzzle, id: "unsynced-import" };
const save = vi.fn((_progress: ArtworkProgress) => Promise.resolve());
const sync = vi.fn(() => Promise.resolve());

function findSyncedPuzzle(artworkId: string) {
  return [puzzle, syncedImport].find(({ id }) => id === artworkId);
}

let page: ReturnType<typeof stubBrowserPage>;
let syncedAccountId: string | null;
let stop: () => void;

beforeEach(() => {
  syncedAccountId = "player";
  page = stubBrowserPage(() => syncedAccountId);
  stop = saveProgressWhenHidden({ findSyncedPuzzle, save, sync, userId: "player" });
});

afterEach(() => {
  stop();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

function paint(cells: number[], repository = new MemoryProgressRepository()) {
  const progress = createPuzzleProgress(puzzle);
  for (const cell of cells) {
    progress.paintedPixels[cell] = puzzle.targetPixels[cell];
  }
  return savePuzzleProgress(puzzle, progress, repository);
}

function sentFirstBytes() {
  return save.mock.calls.map(([progress]) => progress.paintedCells[0]);
}

describe("saveProgressWhenHidden", () => {
  it("sends the latest painting once, and nothing while the page is visible", async () => {
    await paint([0]);
    await paint([0, 1]);
    expect(save).not.toHaveBeenCalled();

    page.hide();
    page.hide();
    expect(sentFirstBytes()).toEqual([0b11]);
  });

  it("sends strokes saved while the page is closing before the browser finishes storing them", () => {
    const repository = new MemoryProgressRepository();
    repository.put = () => new Promise(() => undefined);

    page.hide();
    paint([0], repository);
    expect(sentFirstBytes()).toEqual([0b1]);
  });

  it.each([null, "someone-else"])("waits for the first sync when the browser last synced %s", async (accountId) => {
    syncedAccountId = accountId;
    await paint([0]);
    page.hide();
    expect(save).not.toHaveBeenCalled();
  });

  it("sends painting on synced imports only", () => {
    for (const imported of [syncedImport, unsyncedImport]) {
      const progress = createPuzzleProgress(imported);
      progress.paintedPixels[0] = imported.targetPixels[0];
      savePuzzleProgress(imported, progress, new MemoryProgressRepository());
    }
    page.hide();
    expect(save.mock.calls.map(([{ artworkId }]) => artworkId)).toEqual(["synced-import"]);
  });

  it("leaves a restart to the full sync, so it can't clear painting from another device", async () => {
    await paint([0]);
    await paint([]);
    page.hide();
    expect(save).not.toHaveBeenCalled();
    expect(sync).toHaveBeenCalledOnce();
  });
});
