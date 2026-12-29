import { beforeEach, describe, expect, it } from "vitest";
import { deleteImportedPuzzle, renameImportedPuzzle } from "@/levels/imported-levels";
import { syncImports } from "@/sync/sync-imports";
import { MemoryArtworkRepository } from "./helpers/memory-artwork-repository";
import { MemoryImportServer } from "./helpers/memory-import-server";
import { MemoryProgressRepository } from "./helpers/memory-progress-repository";

const content = { height: 1, palette: ["#111111", "#eeeeee"], targetPixels: new Uint8Array([0, 1]), width: 2 };

let artworks: MemoryArtworkRepository;
let progress: MemoryProgressRepository;
let server: MemoryImportServer;

beforeEach(() => {
  artworks = new MemoryArtworkRepository();
  progress = new MemoryProgressRepository();
  server = new MemoryImportServer();
});

function importInBrowser(id: string, { createdAt = 1000, name = "Cat", updatedAt = 1000 } = {}) {
  artworks.values.set(id, { ...content, createdAt, id, name, updatedAt, version: 1 });
}

function importInAccount(id: string, { name = "Cat", updatedAt = 1000 } = {}) {
  server.rows.set(id, { ...content, createdAt: new Date(1000), id, name, updatedAt: new Date(updatedAt) });
}

function paintInBrowser(artworkId: string) {
  const paintedCells = new Uint8Array([1]);
  progress.values.set(artworkId, { artworkId, paintedCells, puzzleSignature: "cat", updatedAt: 1000, version: 1 });
}

function sync() {
  return syncImports({ ...server.list(), artworkRepository: artworks, progressRepository: progress, server });
}

describe("syncImports", () => {
  it("brings the account's imports to a new device", async () => {
    importInAccount("cat");
    await sync();
    expect(artworks.values.get("cat")).toEqual({
      ...content,
      createdAt: 1000,
      id: "cat",
      name: "Cat",
      updatedAt: 1000,
      version: 1,
    });
  });

  it("fills the account's free slots with the oldest imports and leaves the rest in the browser", async () => {
    server.importLimit = 3;
    importInAccount("synced");
    importInBrowser("newest", { createdAt: 4000 });
    importInBrowser("oldest", { createdAt: 2000 });
    importInBrowser("middle", { createdAt: 3000 });

    const result = await sync();
    expect([...server.rows.keys()].sort()).toEqual(["middle", "oldest", "synced"]);
    expect(result).toMatchObject({ importLimit: 3, unsyncedIds: ["newest"] });
    expect(artworks.values.has("newest")).toBe(true);
  });

  it("gives a slot freed by a delete to the next import", async () => {
    server.importLimit = 1;
    importInBrowser("first", { createdAt: 1000 });
    importInBrowser("second", { createdAt: 2000 });
    await sync();

    await deleteImportedPuzzle("first", artworks);
    await expect(sync()).resolves.toMatchObject({ syncedIds: ["second"], unsyncedIds: [] });
  });

  it("keeps an import in the browser when another device takes the last slot first", async () => {
    server.importLimit = 1;
    importInBrowser("cat");
    server.save = () => Promise.resolve(undefined);
    await expect(sync()).resolves.toMatchObject({ syncedIds: [], unsyncedIds: ["cat"] });
    expect(artworks.values.has("cat")).toBe(true);
  });

  it("deletes an import from the account instead of downloading it again", async () => {
    importInBrowser("cat");
    await sync();
    await deleteImportedPuzzle("cat", artworks);
    await sync();
    await sync();
    expect(server.rows.has("cat")).toBe(false);
    expect(artworks.values.has("cat")).toBe(false);
  });

  it("retries a delete the server never received", async () => {
    importInBrowser("cat");
    await sync();
    await deleteImportedPuzzle("cat", artworks);

    const { delete: deleteFromAccount } = server;
    server.delete = () => Promise.reject(new Error("Offline"));
    await expect(sync()).rejects.toThrow("Offline");

    server.delete = deleteFromAccount;
    await sync();
    expect(server.rows.has("cat")).toBe(false);
  });

  it("deletes an import that was still uploading during the delete", async () => {
    importInBrowser("cat");
    const { save } = server;
    server.save = async (artwork) => {
      await deleteImportedPuzzle("cat", artworks);
      await sync();
      return save.call(server, artwork);
    };
    await sync();
    await sync();
    expect(server.rows.has("cat")).toBe(false);
    expect(artworks.values.has("cat")).toBe(false);
  });

  it("removes the artwork and painting of an import deleted on another device, even after a rename", async () => {
    importInBrowser("cat");
    paintInBrowser("cat");
    await sync();
    await server.delete("cat");
    await renameImportedPuzzle("cat", "Tiger", artworks);

    await expect(sync()).resolves.toMatchObject({ deletedIds: ["cat"], syncedIds: [] });
    expect(artworks.values.has("cat")).toBe(false);
    expect(progress.values.has("cat")).toBe(false);
  });

  it.each([
    { account: 1000, browser: 2000, latest: "Browser name" },
    { account: 2000, browser: 1000, latest: "Account name" },
  ])("keeps the latest rename on both sides: $latest", async ({ account, browser, latest }) => {
    importInAccount("cat", { name: "Account name", updatedAt: account });
    importInBrowser("cat", { name: "Browser name", updatedAt: browser });
    await sync();
    expect(server.rows.get("cat")?.name).toBe(latest);
    expect(artworks.values.get("cat")?.name).toBe(latest);
  });

  it("shortens an old long name for the account once and keeps it in the browser", async () => {
    const longName = "x".repeat(80);
    importInBrowser("cat", { name: longName });
    await sync();
    await sync();
    expect(server.rows.get("cat")?.name).toBe("x".repeat(60));
    expect(artworks.values.get("cat")?.name).toBe(longName);
    expect(server.saves).toEqual(["cat"]);
  });
});
