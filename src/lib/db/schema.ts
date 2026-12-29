// biome-ignore-all assist/source/useSortedKeys: Columns read better with ids first and timestamps last.
import { defineRelations, sql } from "drizzle-orm";
import { bytea, check, integer, pgTable, primaryKey, text, timestamp } from "drizzle-orm/pg-core";
import { user } from "./auth-schema";

// biome-ignore lint/performance/noBarrelFile: Drizzle Kit and the app read every table from this file.
export * from "./auth-schema";

export const importedArtwork = pgTable.withRLS(
  "imported_artwork",
  {
    id: text("id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    name: text("name"),
    width: integer("width").notNull(),
    height: integer("height").notNull(),
    palette: text("palette").array(),
    targetPixels: bytea("target_pixels"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.id] }),
    check(
      "imported_artwork_content_check",
      sql`num_nonnulls(${table.name}, ${table.palette}, ${table.targetPixels}) = case when ${table.deletedAt} is null then 3 else 0 end`
    ),
  ]
);

export const artworkProgress = pgTable.withRLS(
  "artwork_progress",
  {
    artworkId: text("artwork_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    puzzleSignature: text("puzzle_signature").notNull(),
    // "Start over" adds one. The higher attempt wins, and equal attempts combine their painted cells.
    attempt: integer("attempt").default(1).notNull(),
    paintedCells: bytea("painted_cells").notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.artworkId] })]
);

export const puzzleCompletion = pgTable.withRLS(
  "puzzle_completion",
  {
    artworkId: text("artwork_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    source: text("source", { enum: ["catalog", "imported"] }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.artworkId] })]
);

export const achievementUnlock = pgTable.withRLS(
  "achievement_unlock",
  {
    achievementId: text("achievement_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    unlockedAt: timestamp("unlocked_at", { withTimezone: true }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.achievementId] })]
);

const tables = { achievementUnlock, artworkProgress, importedArtwork, puzzleCompletion, user };

export const relations = defineRelations(tables, (r) => ({
  user: {
    completions: r.many.puzzleCompletion({ from: r.user.id, to: r.puzzleCompletion.userId }),
    imports: r.many.importedArtwork({ from: r.user.id, to: r.importedArtwork.userId }),
    progress: r.many.artworkProgress({ from: r.user.id, to: r.artworkProgress.userId }),
    unlocks: r.many.achievementUnlock({ from: r.user.id, to: r.achievementUnlock.userId }),
  },
}));
