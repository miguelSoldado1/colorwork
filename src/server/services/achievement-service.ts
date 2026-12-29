import { eq, sql } from "drizzle-orm";
import { ACHIEVEMENTS } from "@/achievements/achievement-catalog";
import { getDb } from "@/lib/db";
import { achievementUnlock, puzzleCompletion, user } from "@/lib/db/schema";
import type { AuthContext } from "@/lib/auth-middleware";
import type { SaveAchievementsInput } from "../functions/achievement-functions";

const MAX_STORED_COMPLETIONS = 1000;
const ACHIEVEMENT_IDS = new Set<string>(ACHIEVEMENTS.map(({ id }) => id));

export async function saveAchievementsService(
  { completions, unlocks }: SaveAchievementsInput,
  { userId }: AuthContext
) {
  const knownUnlocks = unlocks.filter(({ achievementId }) => ACHIEVEMENT_IDS.has(achievementId));

  const db = getDb();
  await db.transaction(async (transaction) => {
    if (completions.length > 0) {
      // Without this lock, requests sent at the same time could go over the limit together.
      await transaction.select({ id: user.id }).from(user).where(eq(user.id, userId)).for("no key update");
      const storedCompletions = await transaction.$count(puzzleCompletion, eq(puzzleCompletion.userId, userId));
      const freeSlots = Math.max(0, MAX_STORED_COMPLETIONS - storedCompletions);
      const newCompletions = completions.slice(0, freeSlots);

      if (newCompletions.length > 0) {
        await transaction
          .insert(puzzleCompletion)
          .values(newCompletions.map((completion) => ({ ...completion, userId })))
          .onConflictDoNothing();
      }
    }

    if (knownUnlocks.length > 0) {
      await transaction
        .insert(achievementUnlock)
        .values(knownUnlocks.map((unlock) => ({ ...unlock, userId })))
        .onConflictDoUpdate({
          set: { unlockedAt: sql`least(${achievementUnlock.unlockedAt}, excluded.unlocked_at)` },
          target: [achievementUnlock.userId, achievementUnlock.achievementId],
        });
    }
  });
}
