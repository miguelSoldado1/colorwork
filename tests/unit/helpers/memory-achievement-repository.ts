import type { AchievementRepository, AchievementTransaction } from "@/achievements/achievement-storage";
import type { StoredAchievementUnlockV1, StoredPuzzleCompletionV1 } from "@/storage/colorwork-database";

export class MemoryAchievementRepository implements AchievementRepository {
  readonly completedPuzzles = new Map<string, StoredPuzzleCompletionV1>();
  readonly importedPuzzleIds = new Set<string>();
  readonly unlockedAchievements = new Map<string, StoredAchievementUnlockV1>();

  update<Result>(operation: (transaction: AchievementTransaction) => Result) {
    return Promise.resolve(
      operation({
        completedPuzzles: this.completedPuzzles,
        importedPuzzleIds: this.importedPuzzleIds,
        markChanged: () => undefined,
        recordCompletion: (record) => {
          if (this.completedPuzzles.has(record.artworkId)) {
            return false;
          }

          this.completedPuzzles.set(record.artworkId, structuredClone(record));
          return true;
        },
        recordUnlock: (record) => {
          const stored = this.unlockedAchievements.get(record.achievementId);
          if (stored && stored.unlockedAt <= record.unlockedAt) {
            return false;
          }

          this.unlockedAchievements.set(record.achievementId, structuredClone(record));
          return true;
        },
        unlockedAchievements: this.unlockedAchievements,
      })
    );
  }
}
