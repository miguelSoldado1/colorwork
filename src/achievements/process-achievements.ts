import { trackAchievementUnlocked } from "@/analytics/posthog";
import { findLevel } from "@/levels/level-catalog";
import { ACHIEVEMENTS } from "./achievement-catalog";
import { indexedDbAchievementRepository } from "./achievement-storage";
import { findNewlyUnlockedAchievements } from "./evaluate-achievements";
import type { LevelSource } from "@/levels/describe-level";
import type { StoredAchievementUnlockV1 } from "@/storage/colorwork-database";
import type { AchievementDefinition, AchievementMetric } from "./achievement-catalog";
import type { AchievementTransaction } from "./achievement-storage";
import type { AchievementMetricValues } from "./evaluate-achievements";

const IMPORT_METRICS = new Set<AchievementMetric>(["stored-imported-puzzles"]);
const ALL_ACHIEVEMENT_METRICS = new Set(ACHIEVEMENTS.map(({ criteria }) => criteria.metric));

export interface PuzzleCompletionFact {
  artworkId: string;
  source: LevelSource;
}

export interface AccountUnlock {
  achievementId: string;
  unlockedAt: Date;
}

export interface AchievementState {
  metricValues: AchievementMetricValues;
  unlockedAchievements: ReadonlyMap<string, StoredAchievementUnlockV1>;
}

export function evaluateImportedPuzzleAchievements() {
  const now = Date.now();

  return indexedDbAchievementRepository
    .update((transaction) => {
      transaction.markChanged();
      return unlockMatchingAchievements(transaction, IMPORT_METRICS, now);
    })
    .then(trackUnlocks);
}

export function recordAccountUnlocks(unlocks: readonly AccountUnlock[]) {
  return indexedDbAchievementRepository.update((transaction) => {
    for (const { achievementId, unlockedAt } of unlocks) {
      transaction.recordUnlock({ achievementId, unlockedAt: unlockedAt.getTime(), version: 1 });
    }
  });
}

export async function reconcileAchievements(completions: readonly PuzzleCompletionFact[]) {
  const now = Date.now();

  const result = await indexedDbAchievementRepository.update((transaction) => {
    for (const completion of completions) {
      transaction.recordCompletion({ ...completion, version: 1 });
    }

    const newlyUnlocked = unlockMatchingAchievements(transaction, ALL_ACHIEVEMENT_METRICS, now);

    return {
      completedPuzzles: [...transaction.completedPuzzles.values()],
      newlyUnlocked,
      state: {
        metricValues: getAchievementMetricValues(transaction),
        unlockedAchievements: new Map(transaction.unlockedAchievements),
      } satisfies AchievementState,
    };
  });
  trackUnlocks(result.newlyUnlocked);
  return result;
}

function trackUnlocks(achievements: AchievementDefinition[]) {
  for (const achievement of achievements) {
    trackAchievementUnlocked(achievement.id);
  }
  return achievements;
}

function unlockMatchingAchievements(
  transaction: AchievementTransaction,
  metrics: ReadonlySet<AchievementMetric>,
  unlockedAt: number
) {
  const candidates = ACHIEVEMENTS.filter(({ criteria }) => metrics.has(criteria.metric));
  const unlockedIds = new Set(transaction.unlockedAchievements.keys());
  const matching = findNewlyUnlockedAchievements(candidates, getAchievementMetricValues(transaction), unlockedIds);
  const newlyUnlocked: AchievementDefinition[] = [];

  for (const achievement of matching) {
    if (transaction.recordUnlock({ achievementId: achievement.id, unlockedAt, version: 1 })) {
      newlyUnlocked.push(achievement);
    }
  }

  return newlyUnlocked;
}

export function getAchievementMetricValues(transaction: AchievementTransaction) {
  let completedCatalogPuzzles = 0;
  let completedImportedPuzzles = 0;

  for (const completion of transaction.completedPuzzles.values()) {
    if (completion.source === "catalog") {
      completedCatalogPuzzles += 1;
    } else {
      completedImportedPuzzles += 1;
    }
  }

  let storedImportedPuzzles = 0;
  for (const artworkId of transaction.importedPuzzleIds) {
    if (!findLevel(artworkId)) {
      storedImportedPuzzles += 1;
    }
  }

  return {
    "completed-catalog-puzzles": completedCatalogPuzzles,
    "completed-imported-puzzles": completedImportedPuzzles,
    "completed-puzzles": completedCatalogPuzzles + completedImportedPuzzles,
    "stored-imported-puzzles": storedImportedPuzzles,
  };
}
