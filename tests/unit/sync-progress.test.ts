import { beforeEach, describe, expect, it } from "vitest";
import { createPuzzleSignature } from "@/coloring/puzzle-signature";
import { syncProgress } from "@/sync/sync-progress";
import { MemoryProgressRepository } from "./helpers/memory-progress-repository";
import { MemoryProgressServer } from "./helpers/memory-progress-server";
import type { PuzzleDefinition } from "@/coloring/types";

const puzzle = {
  height: 2,
  id: "ghost",
  name: "Ghost",
  palette: ["#111111", "#eeeeee"],
  targetPixels: new Uint8Array(16),
  width: 8,
} satisfies PuzzleDefinition;

let repository: MemoryProgressRepository;
let server: MemoryProgressServer;

beforeEach(() => {
  repository = new MemoryProgressRepository();
  server = new MemoryProgressServer();
});

function paintLocally(cells: number[], attempt = 1) {
  repository.values.set(puzzle.id, {
    artworkId: puzzle.id,
    attempt,
    paintedCells: new Uint8Array(cells),
    puzzleSignature: createPuzzleSignature(puzzle),
    updatedAt: 1000,
    version: 1,
  });
}

function paintOnServer(cells: number[], attempt = 1) {
  server.rows.set(puzzle.id, {
    artworkId: puzzle.id,
    attempt,
    paintedCells: new Uint8Array(cells),
    puzzleSignature: createPuzzleSignature(puzzle),
    updatedAt: new Date(2000),
  });
}

function sync(firstSync: boolean) {
  return syncProgress({ accountProgress: server.list(), firstSync, puzzles: [puzzle], repository, server });
}

function expectBothSides(cells: number[], attempt: number) {
  const expected = { attempt, paintedCells: new Uint8Array(cells) };
  expect(repository.values.get(puzzle.id)).toMatchObject(expected);
  expect(server.rows.get(puzzle.id)).toMatchObject(expected);
}

describe("syncProgress", () => {
  it("brings the account's painting to a new device", async () => {
    paintOnServer([0b0110, 0]);
    await sync(true);
    expectBothSides([0b0110, 0], 1);
  });

  it("combines cells painted on two devices", async () => {
    paintLocally([0b0001, 0]);
    paintOnServer([0b0110, 0]);
    await sync(false);
    expectBothSides([0b0111, 0], 1);
  });

  it.each([
    { account: 3, guest: 1 },
    { account: 1, guest: 3 },
  ])("keeps guest and account painting on the first sync at attempts $guest and $account", async (attempts) => {
    paintLocally([0b0001, 0], attempts.guest);
    paintOnServer([0b0110, 0], attempts.account);
    await sync(true);
    expectBothSides([0b0111, 0], attempts.account);
  });

  it("applies a restart from either side after the first sync", async () => {
    paintLocally([0xff, 0xff]);
    paintOnServer([0, 0], 2);
    await sync(false);
    expectBothSides([0, 0], 2);

    paintLocally([0, 0], 3);
    paintOnServer([0xff, 0xff], 2);
    await sync(false);
    expectBothSides([0, 0], 3);
  });

  it("doesn't let a restart the server never saw clear painting from another device", async () => {
    paintLocally([0, 0], 2);
    await sync(false);
    paintOnServer([0b0110, 0]);
    await sync(false);
    expectBothSides([0b0110, 0], 1);
  });

  it("keeps cells painted while an upload is on its way", async () => {
    paintLocally([0b0001, 0]);
    server.beforeSaveReturns = () => {
      paintLocally([0b1001, 0]);
      return Promise.resolve();
    };
    await sync(false);
    expect(repository.values.get(puzzle.id)?.paintedCells).toEqual(new Uint8Array([0b1001, 0]));
  });

  it("keeps cells a guest paints while the account's later attempt is downloading", async () => {
    paintOnServer([0b0110, 0], 3);
    const { get } = server;
    server.get = (artworkId) => {
      paintLocally([0b0001, 0]);
      return get.call(server, artworkId);
    };
    await sync(true);
    await sync(false);
    expectBothSides([0b0111, 0], 3);
  });

  it("uploads nothing for untouched artwork or progress the server already has", async () => {
    await sync(false);
    paintLocally([0, 0], 2);
    await sync(false);
    paintLocally([0b0001, 0]);
    paintOnServer([0b0001, 0]);
    await sync(false);
    expect(server.uploads).toBe(0);
  });
});
