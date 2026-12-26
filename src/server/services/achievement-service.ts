import { eq, sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { achievementUnlock, puzzleCompletion } from "@/lib/db/schema";
import type { AuthContext } from "@/lib/auth-middleware";
import type { SaveAchievementsInput } from "../functions/achievement-functions";

export async function listAchievementsService({ userId }: AuthContext) {
  const db = getDb();
  const completions = await db
    .select({ artworkId: puzzleCompletion.artworkId, source: puzzleCompletion.source })
    .from(puzzleCompletion)
    .where(eq(puzzleCompletion.userId, userId));
  const unlocks = await db
    .select({ achievementId: achievementUnlock.achievementId, unlockedAt: achievementUnlock.unlockedAt })
    .from(achievementUnlock)
    .where(eq(achievementUnlock.userId, userId));

  return { completions, unlocks };
}

export async function saveAchievementsService(
  { completions, unlocks }: SaveAchievementsInput,
  { userId }: AuthContext
) {
  const db = getDb();
  await db.transaction(async (transaction) => {
    if (completions.length > 0) {
      await transaction
        .insert(puzzleCompletion)
        .values(completions.map((completion) => ({ ...completion, userId })))
        .onConflictDoNothing();
    }

    if (unlocks.length > 0) {
      await transaction
        .insert(achievementUnlock)
        .values(unlocks.map((unlock) => ({ ...unlock, userId })))
        .onConflictDoUpdate({
          set: { unlockedAt: sql`least(${achievementUnlock.unlockedAt}, excluded.unlocked_at)` },
          target: [achievementUnlock.userId, achievementUnlock.achievementId],
        });
    }
  });
}
