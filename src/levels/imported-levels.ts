import { isArtworkNameWithinLimit, normalizeArtworkName } from "@/levels/artwork-name";
import { hasValidPixels } from "@/levels/import-limits";
import { findLevel } from "@/levels/level-catalog";
import { getColorworkDatabase } from "@/storage/colorwork-database";
import type { PuzzleDefinition } from "@/coloring/types";
import type { StoredArtworkV1 } from "@/storage/colorwork-database";

const STORAGE_VERSION = 1;

export type ArtworkChange = (artwork: StoredArtworkV1 | undefined) => StoredArtworkV1 | undefined;

export interface ArtworkRepository {
  delete: (artworkId: string) => Promise<void>;
  forgetDeletion: (artworkId: string) => Promise<void>;
  get: (artworkId: string) => Promise<StoredArtworkV1 | undefined>;
  getAll: () => Promise<StoredArtworkV1[]>;
  getDeletedIds: () => Promise<string[]>;
  put: (artwork: StoredArtworkV1) => Promise<void>;
  update: (artworkId: string, change: ArtworkChange) => Promise<void>;
}

export const indexedDbArtworkRepository: ArtworkRepository = {
  async delete(artworkId) {
    const database = await getColorworkDatabase();
    const transaction = database.transaction(["artworks", "deletedArtworks"], "readwrite");
    await Promise.all([
      transaction.objectStore("artworks").delete(artworkId),
      transaction.objectStore("deletedArtworks").put({ artworkId, version: STORAGE_VERSION }),
      transaction.done,
    ]);
  },
  async forgetDeletion(artworkId) {
    const database = await getColorworkDatabase();
    await database.delete("deletedArtworks", artworkId);
  },
  async get(artworkId) {
    const database = await getColorworkDatabase();
    return database.get("artworks", artworkId);
  },
  async getAll() {
    const database = await getColorworkDatabase();
    return database.getAll("artworks");
  },
  async getDeletedIds() {
    const database = await getColorworkDatabase();
    return database.getAllKeys("deletedArtworks");
  },
  async put(artwork) {
    const database = await getColorworkDatabase();
    await database.put("artworks", artwork);
  },
  async update(artworkId, change) {
    const database = await getColorworkDatabase();
    const transaction = database.transaction(["artworks", "deletedArtworks"], "readwrite");
    const artworks = transaction.objectStore("artworks");
    const [stored, deletion] = await Promise.all([
      artworks.get(artworkId),
      transaction.objectStore("deletedArtworks").get(artworkId),
    ]);
    const artwork = deletion ? undefined : change(stored);
    await Promise.all([artwork && artworks.put(artwork), transaction.done]);
  },
};

export async function saveImportedPuzzle(
  puzzle: PuzzleDefinition,
  repository: ArtworkRepository = indexedDbArtworkRepository
) {
  const stored = await repository.get(puzzle.id);
  const timestamp = Date.now();

  await repository.put({
    createdAt: stored?.createdAt ?? timestamp,
    height: puzzle.height,
    id: puzzle.id,
    name: puzzle.name,
    palette: [...puzzle.palette],
    targetPixels: puzzle.targetPixels.slice(),
    updatedAt: timestamp,
    version: STORAGE_VERSION,
    width: puzzle.width,
  });
}

export async function deleteImportedPuzzle(id: string, repository: ArtworkRepository = indexedDbArtworkRepository) {
  await repository.delete(id);
}

export async function clearImportedPuzzles() {
  const database = await getColorworkDatabase();
  await database.clear("artworks");
}

export async function forgetImportDeletions() {
  const database = await getColorworkDatabase();
  await database.clear("deletedArtworks");
}

export async function renameImportedPuzzle(
  id: string,
  name: string,
  repository: ArtworkRepository = indexedDbArtworkRepository
) {
  const normalizedName = normalizeArtworkName(name);
  if (!isArtworkNameWithinLimit(normalizedName)) {
    throw new RangeError("Artwork names must fit within the supported length.");
  }

  const stored = await repository.get(id);
  if (!stored) {
    throw new Error("The imported artwork could not be found.");
  }

  await repository.put({
    ...stored,
    name: normalizedName,
    updatedAt: Date.now(),
  });
}

export async function findImportedPuzzle(id: string, repository: ArtworkRepository = indexedDbArtworkRepository) {
  const artwork = await repository.get(id);
  return isStoredArtwork(artwork) ? toPuzzle(artwork) : undefined;
}

export async function loadImportedPuzzles(repository: ArtworkRepository = indexedDbArtworkRepository) {
  const artworks = await loadImportedArtworks(repository);
  return artworks.map(toPuzzle);
}

export async function loadImportedArtworks(repository: ArtworkRepository) {
  const records = await repository.getAll();
  return records
    .filter((record) => isStoredArtwork(record) && !findLevel(record.id))
    .toSorted((first, second) => first.createdAt - second.createdAt);
}

function toPuzzle({ height, id, name, palette, targetPixels, width }: StoredArtworkV1) {
  return { height, id, name, palette: [...palette], targetPixels: targetPixels.slice(), width };
}

function isStoredArtwork(value: unknown): value is StoredArtworkV1 {
  if (!(value && typeof value === "object")) {
    return false;
  }

  const { createdAt, height, id, name, palette, targetPixels, updatedAt, version, width } =
    value as Partial<StoredArtworkV1>;
  const hasIdentity = typeof id === "string" && id !== "" && typeof name === "string";
  const hasTimestamps = typeof createdAt === "number" && typeof updatedAt === "number";
  const hasSize = isPositiveInteger(width) && isPositiveInteger(height);
  const hasPalette =
    Array.isArray(palette) && palette.length > 0 && palette.every((color) => typeof color === "string");
  const hasPixels =
    hasSize &&
    hasPalette &&
    targetPixels instanceof Uint8Array &&
    hasValidPixels({ height, palette, targetPixels, width });

  return version === STORAGE_VERSION && hasIdentity && hasTimestamps && hasPixels;
}

function isPositiveInteger(value: unknown): value is number {
  return Number.isInteger(value) && Number(value) > 0;
}
