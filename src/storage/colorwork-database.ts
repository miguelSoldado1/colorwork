import { openDB } from "idb";
import type { DBSchema } from "idb";

const DATABASE_NAME = "colorwork";
const DATABASE_VERSION = 3;

export interface StoredAchievementUnlockV1 {
  achievementId: string;
  unlockedAt: number;
  version: 1;
}

export interface StoredArtworkV1 {
  createdAt: number;
  height: number;
  id: string;
  name: string;
  palette: string[];
  targetPixels: Uint8Array;
  updatedAt: number;
  version: 1;
  width: number;
}

export interface StoredArtworkDeletionV1 {
  artworkId: string;
  version: 1;
}

export interface StoredProgressV1 {
  artworkId: string;
  attempt?: number;
  paintedCells: Uint8Array;
  puzzleSignature: string;
  updatedAt: number;
  version: 1;
}

export interface StoredPuzzleCompletionV1 {
  artworkId: string;
  source: "catalog" | "imported";
  version: 1;
}

interface ColorworkDatabase extends DBSchema {
  achievementUnlocks: {
    key: string;
    value: StoredAchievementUnlockV1;
  };
  artworks: {
    key: string;
    value: StoredArtworkV1;
  };
  deletedArtworks: {
    key: string;
    value: StoredArtworkDeletionV1;
  };
  progress: {
    key: string;
    value: StoredProgressV1;
  };
  puzzleCompletions: {
    key: string;
    value: StoredPuzzleCompletionV1;
  };
}

let databasePromise: ReturnType<typeof openDB<ColorworkDatabase>> | undefined;

export function getColorworkDatabase() {
  if (!databasePromise) {
    const pendingDatabase = openDB<ColorworkDatabase>(DATABASE_NAME, DATABASE_VERSION, {
      blocking() {
        // Let a newer deployment upgrade the schema instead of leaving it blocked by this tab.
        pendingDatabase.then(
          (database) => {
            database.close();
            resetDatabasePromise(pendingDatabase);
          },
          () => resetDatabasePromise(pendingDatabase)
        );
      },
      terminated() {
        resetDatabasePromise(pendingDatabase);
      },
      upgrade(database) {
        if (!database.objectStoreNames.contains("achievementUnlocks")) {
          database.createObjectStore("achievementUnlocks", { keyPath: "achievementId" });
        }
        if (!database.objectStoreNames.contains("artworks")) {
          database.createObjectStore("artworks", { keyPath: "id" });
        }
        if (!database.objectStoreNames.contains("deletedArtworks")) {
          database.createObjectStore("deletedArtworks", { keyPath: "artworkId" });
        }
        if (!database.objectStoreNames.contains("progress")) {
          database.createObjectStore("progress", { keyPath: "artworkId" });
        }
        if (!database.objectStoreNames.contains("puzzleCompletions")) {
          database.createObjectStore("puzzleCompletions", { keyPath: "artworkId" });
        }
      },
    });
    databasePromise = pendingDatabase;
    pendingDatabase.catch(() => {
      resetDatabasePromise(pendingDatabase);
    });
  }

  return databasePromise;
}

function resetDatabasePromise(pendingDatabase: ReturnType<typeof openDB<ColorworkDatabase>>) {
  if (databasePromise === pendingDatabase) {
    databasePromise = undefined;
  }
}
