import { and, eq, sql } from "drizzle-orm";
import { countPaintedCellBytes } from "@/coloring/progress";
import { createPuzzleSignature } from "@/coloring/puzzle-signature";
import { findLevel } from "@/levels/level-catalog";
import { getDb } from "@/lib/db";
import { artworkProgress } from "@/lib/db/schema";
import { mergeProgress } from "@/sync/merge-progress";
import { findSyncedImport } from "./import-service";
import type { PuzzleDefinition } from "@/coloring/types";
import type { AuthContext } from "@/lib/auth-middleware";
import type { GetProgressInput, SaveProgressInput } from "../functions/progress-functions";

export function listProgressService({ userId }: AuthContext) {
  const db = getDb();

  return db
    .select({
      artworkId: artworkProgress.artworkId,
      attempt: artworkProgress.attempt,
      paintedCellsHash: sql<string>`encode(sha256(${artworkProgress.paintedCells}), 'hex')`,
      puzzleSignature: artworkProgress.puzzleSignature,
    })
    .from(artworkProgress)
    .where(eq(artworkProgress.userId, userId));
}

export async function getProgressService({ artworkId }: GetProgressInput, { userId }: AuthContext) {
  const db = getDb();

  const rows = await db
    .select()
    .from(artworkProgress)
    .where(and(eq(artworkProgress.userId, userId), eq(artworkProgress.artworkId, artworkId)));

  return rows.at(0);
}

export function saveProgressService(data: SaveProgressInput, { userId }: AuthContext) {
  const db = getDb();

  return db.transaction(async (transaction) => {
    const puzzle =
      findLevel(data.artworkId) ?? (await findSyncedImport({ artworkId: data.artworkId, db: transaction, userId }));
    assertProgressFitsPuzzle(data, puzzle);

    const [created] = await transaction
      .insert(artworkProgress)
      .values({ ...data, paintedCells: Buffer.from(data.paintedCells), userId })
      .onConflictDoNothing()
      .returning();

    if (created) {
      return created;
    }

    const isSameArtwork = and(eq(artworkProgress.userId, userId), eq(artworkProgress.artworkId, data.artworkId));
    const [stored] = await transaction.select().from(artworkProgress).where(isSameArtwork).for("update");

    const artworkChanged = stored.puzzleSignature !== data.puzzleSignature;
    const { attempt, paintedCells, puzzleSignature, updatedAt } = artworkChanged ? data : mergeProgress(stored, data);

    const [updated] = await transaction
      .update(artworkProgress)
      .set({ attempt, paintedCells: Buffer.from(paintedCells), puzzleSignature, updatedAt })
      .where(isSameArtwork)
      .returning();
    return updated;
  });
}

function assertProgressFitsPuzzle(
  { paintedCells, puzzleSignature }: SaveProgressInput,
  puzzle: PuzzleDefinition | undefined
) {
  if (!puzzle) {
    throw new Error("This artwork can't be synced");
  }

  if (puzzleSignature !== createPuzzleSignature(puzzle)) {
    throw new Error("This artwork has changed. Reload Colorwork to keep syncing.");
  }

  if (paintedCells.length !== countPaintedCellBytes(puzzle)) {
    throw new Error("This progress doesn't fit the artwork");
  }
}
