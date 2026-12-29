import { and, eq, isNull, sql } from "drizzle-orm";
import { hasValidPixels, isWithinImportLimits } from "@/levels/import-limits";
import { findLevel } from "@/levels/level-catalog";
import { getDb } from "@/lib/db";
import { artworkProgress, importedArtwork, user } from "@/lib/db/schema";
import type { AuthContext } from "@/lib/auth-middleware";
import type { Db } from "@/lib/db";
import type { ImportIdInput, SaveImportInput } from "../functions/import-functions";

const DEFAULT_IMPORT_LIMIT = 5;

const importSummary = {
  deletedAt: importedArtwork.deletedAt,
  id: importedArtwork.id,
  name: importedArtwork.name,
  updatedAt: importedArtwork.updatedAt,
};

export async function listImportsService({ userId }: AuthContext) {
  const db = getDb();
  const [{ importLimit }] = await selectImportLimit(db, userId);
  const imports = await db.select(importSummary).from(importedArtwork).where(eq(importedArtwork.userId, userId));

  return { accountId: userId, importLimit, imports };
}

export function getImportService({ artworkId }: ImportIdInput, { userId }: AuthContext) {
  const db = getDb();

  return findSyncedImport({ artworkId, db, userId });
}

export function saveImportService(data: SaveImportInput, { userId }: AuthContext) {
  assertImportedArtwork(data);

  const db = getDb();

  return db.transaction(async (transaction) => {
    const [{ importLimit }] = await selectImportLimit(transaction, userId).for("no key update");

    const isSameImport = matchImport(data.id, userId);
    const [stored] = await transaction.select(importSummary).from(importedArtwork).where(isSameImport).for("update");

    if (stored) {
      const isNewerName = !stored.deletedAt && data.updatedAt > stored.updatedAt;
      if (!isNewerName) {
        return stored;
      }

      const [renamed] = await transaction
        .update(importedArtwork)
        .set({ name: data.name, updatedAt: data.updatedAt })
        .where(isSameImport)
        .returning(importSummary);
      return renamed;
    }

    const isSyncedImport = and(eq(importedArtwork.userId, userId), isNull(importedArtwork.deletedAt));
    const syncedImports = await transaction.$count(importedArtwork, isSyncedImport);
    if (syncedImports >= importLimit) {
      return;
    }

    const [created] = await transaction
      .insert(importedArtwork)
      .values({ ...data, targetPixels: Buffer.from(data.targetPixels), userId })
      .returning(importSummary);
    return created;
  });
}

export function deleteImportService({ artworkId }: ImportIdInput, { userId }: AuthContext) {
  const db = getDb();

  return db.transaction(async (transaction) => {
    const [deleted] = await transaction
      .update(importedArtwork)
      .set({ deletedAt: new Date(), name: null, palette: null, targetPixels: null })
      .where(and(matchImport(artworkId, userId), isNull(importedArtwork.deletedAt)))
      .returning({ id: importedArtwork.id });

    if (deleted) {
      await transaction
        .delete(artworkProgress)
        .where(and(eq(artworkProgress.userId, userId), eq(artworkProgress.artworkId, artworkId)));
    }
  });
}

interface FindSyncedImportOptions {
  artworkId: string;
  db: Pick<Db, "select">;
  userId: string;
}

export async function findSyncedImport({ artworkId, db, userId }: FindSyncedImportOptions) {
  const [stored] = await db.select().from(importedArtwork).where(matchImport(artworkId, userId));
  if (!(stored?.name && stored.palette && stored.targetPixels)) {
    return;
  }

  const { createdAt, height, id, name, palette, targetPixels, updatedAt, width } = stored;
  return { createdAt, height, id, name, palette, targetPixels, updatedAt, width };
}

function selectImportLimit(db: Pick<Db, "select">, userId: string) {
  return db
    .select({ importLimit: sql<number>`coalesce(${user.importLimit}, ${DEFAULT_IMPORT_LIMIT})` })
    .from(user)
    .where(eq(user.id, userId));
}

function matchImport(artworkId: string, userId: string) {
  return and(eq(importedArtwork.userId, userId), eq(importedArtwork.id, artworkId));
}

function assertImportedArtwork(artwork: SaveImportInput) {
  if (findLevel(artwork.id)) {
    throw new Error("This artwork is already in the catalog");
  }

  if (!(isWithinImportLimits(artwork) && hasValidPixels(artwork))) {
    throw new Error("This artwork can't be synced");
  }
}
