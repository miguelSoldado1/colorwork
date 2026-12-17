import { describe, expect, it } from "vitest";
import {
  type ArtworkRepository,
  findImportedPuzzle,
  loadImportedPuzzles,
  renameImportedPuzzle,
  saveImportedPuzzle,
} from "@/levels/imported-levels";
import type { PuzzleDefinition } from "@/coloring/types";
import type { StoredArtworkV1 } from "@/storage/colorwork-database";

const puzzle = {
  height: 2,
  id: "imported-artwork",
  name: "Imported artwork",
  palette: ["#111111", "#eeeeee"],
  targetPixels: new Uint8Array([0, 1, 1, 0]),
  width: 2,
} satisfies PuzzleDefinition;

class MemoryArtworkRepository implements ArtworkRepository {
  readonly values = new Map<string, StoredArtworkV1>();

  delete(artworkId: string) {
    this.values.delete(artworkId);
    return Promise.resolve();
  }

  get(artworkId: string) {
    const record = this.values.get(artworkId);
    return Promise.resolve(record ? structuredClone(record) : undefined);
  }

  getAll() {
    return Promise.resolve(Array.from(this.values.values(), (record) => structuredClone(record)));
  }

  put(record: StoredArtworkV1) {
    this.values.set(record.id, structuredClone(record));
    return Promise.resolve();
  }
}

describe("imported artwork storage", () => {
  it("round-trips an imported puzzle through persistent records", async () => {
    const repository = new MemoryArtworkRepository();

    await saveImportedPuzzle(puzzle, repository);

    await expect(findImportedPuzzle(puzzle.id, repository)).resolves.toEqual(puzzle);
    await expect(loadImportedPuzzles(repository)).resolves.toEqual([puzzle]);
  });

  it("renames an imported puzzle without changing its identity or pixel data", async () => {
    const repository = new MemoryArtworkRepository();
    await saveImportedPuzzle(puzzle, repository);
    const before = repository.values.get(puzzle.id);
    if (!before) {
      throw new Error("The artwork fixture was not stored.");
    }

    await renameImportedPuzzle(puzzle.id, "  Better name  ", repository);

    const after = repository.values.get(puzzle.id);
    expect(after).toMatchObject({
      createdAt: before.createdAt,
      height: puzzle.height,
      id: puzzle.id,
      name: "Better name",
      palette: puzzle.palette,
      targetPixels: puzzle.targetPixels,
      width: puzzle.width,
    });
    expect(after?.updatedAt).toBeGreaterThanOrEqual(before.updatedAt);
  });

  it("uses the default name for an empty rename", async () => {
    const repository = new MemoryArtworkRepository();
    await saveImportedPuzzle(puzzle, repository);

    await renameImportedPuzzle(puzzle.id, "   ", repository);

    await expect(findImportedPuzzle(puzzle.id, repository)).resolves.toMatchObject({ name: "Custom puzzle" });
  });

  it("rejects overlong names and missing imported artwork", async () => {
    const repository = new MemoryArtworkRepository();
    await saveImportedPuzzle(puzzle, repository);

    await expect(renameImportedPuzzle(puzzle.id, "x".repeat(61), repository)).rejects.toBeInstanceOf(RangeError);
    await expect(renameImportedPuzzle("missing-artwork", "New name", repository)).rejects.toThrow(
      "The imported artwork could not be found."
    );
    await expect(findImportedPuzzle(puzzle.id, repository)).resolves.toEqual(puzzle);
  });

  it("ignores malformed records instead of opening a broken board", async () => {
    const repository = new MemoryArtworkRepository();
    await saveImportedPuzzle(puzzle, repository);
    const record = repository.values.get(puzzle.id);
    if (!record) {
      throw new Error("The artwork fixture was not stored.");
    }
    repository.values.set(puzzle.id, { ...record, targetPixels: new Uint8Array([4, 4, 4, 4]) });

    await expect(findImportedPuzzle(puzzle.id, repository)).resolves.toBeUndefined();
    await expect(loadImportedPuzzles(repository)).resolves.toEqual([]);
  });
});
