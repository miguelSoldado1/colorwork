import { reconcileAchievements, recordAccountUnlocks } from "@/achievements/process-achievements";
import type { AchievementDefinition } from "@/achievements/achievement-catalog";
import type { AccountUnlock, PuzzleCompletionFact } from "@/achievements/process-achievements";

export interface AccountAchievements {
  completions: PuzzleCompletionFact[];
  unlocks: AccountUnlock[];
}

export interface AchievementServer {
  list: () => Promise<AccountAchievements>;
  save: (achievements: AccountAchievements) => Promise<void>;
}

interface SyncAchievementsOptions {
  onUnlocked: (achievement: AchievementDefinition) => void;
  server: AchievementServer;
}

export async function syncAchievements({ onUnlocked, server }: SyncAchievementsOptions) {
  const account = await server.list();

  await recordAccountUnlocks(account.unlocks);
  const { completedPuzzles, newlyUnlocked, state } = await reconcileAchievements(account.completions);
  for (const achievement of newlyUnlocked) {
    onUnlocked(achievement);
  }

  const accountCompletionIds = new Set(account.completions.map(({ artworkId }) => artworkId));
  const completions = completedPuzzles.filter(({ artworkId }) => !accountCompletionIds.has(artworkId));

  const accountUnlockTimes = new Map(
    account.unlocks.map(({ achievementId, unlockedAt }) => [achievementId, unlockedAt.getTime()])
  );
  const unlocks = Array.from(state.unlockedAchievements.values(), ({ achievementId, unlockedAt }) => ({
    achievementId,
    unlockedAt: new Date(unlockedAt),
  })).filter(({ achievementId, unlockedAt }) => {
    const accountTime = accountUnlockTimes.get(achievementId);
    return accountTime === undefined || unlockedAt.getTime() < accountTime;
  });

  if (completions.length > 0 || unlocks.length > 0) {
    await server.save({ completions, unlocks });
  }

  return state.unlockedAchievements.size;
}
