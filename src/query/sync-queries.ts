import { queryOptions } from "@tanstack/react-query";
import { showAchievementToast } from "@/achievements/show-achievement-toast";
import { indexedDbProgressRepository } from "@/coloring/progress-storage";
import { logSync } from "@/debug/log-sync";
import { indexedDbArtworkRepository, loadImportedPuzzles } from "@/levels/imported-levels";
import { LEVELS } from "@/levels/level-catalog";
import { tryCatch } from "@/lib/try-catch";
import { listAchievements, saveAchievements } from "@/server/functions/achievement-functions";
import { deleteImport, getImport, listImports, saveImport } from "@/server/functions/import-functions";
import { getProgress, listProgress, saveProgress } from "@/server/functions/progress-functions";
import { syncAchievements } from "@/sync/sync-achievements";
import { syncImports } from "@/sync/sync-imports";
import { syncProgress } from "@/sync/sync-progress";
import { clearSyncedAccountId, loadSyncedAccountId, saveSyncedAccountId } from "@/sync/synced-account";
import { achievementQueryKeys } from "./achievement-queries";
import { artworkQueryKeys } from "./artwork-queries";
import type { AchievementServer } from "@/sync/sync-achievements";
import type { ImportServer } from "@/sync/sync-imports";
import type { ProgressServer } from "@/sync/sync-progress";

const achievementServer: AchievementServer = {
  list: () => listAchievements(),
  save: (achievements) => {
    logSync(`Uploading ${achievements.completions.length} finishes and ${achievements.unlocks.length} awards`);
    return saveAchievements({ data: achievements });
  },
};

const importServer: ImportServer = {
  delete: (artworkId) => {
    logSync(`Deleting import ${artworkId}`);
    return deleteImport({ data: { artworkId } });
  },
  get: (artworkId) => {
    logSync(`Downloading import ${artworkId}`);
    return getImport({ data: { artworkId } });
  },
  list: () => listImports(),
  save: (artwork) => {
    logSync(`Uploading import ${artwork.id}`);
    return saveImport({ data: artwork });
  },
};

const progressServer: ProgressServer = {
  get: (artworkId) => {
    logSync(`Downloading ${artworkId}`);
    return getProgress({ data: { artworkId } });
  },
  list: () => listProgress(),
  save: (progress) => {
    logSync(`Uploading ${progress.artworkId}`);
    return saveProgress({ data: progress });
  },
};

export const syncQueryKeys = {
  account: (userId: string | undefined) => ["sync", userId] as const,
  all: ["sync"] as const,
};

export function syncQueryOptions(userId: string | undefined) {
  return queryOptions({
    enabled: userId !== undefined,
    networkMode: "online",
    queryFn: async ({ client }) => {
      if (!userId) {
        return null;
      }

      const firstSync = loadSyncedAccountId() !== userId;
      if (firstSync) {
        clearSyncedAccountId();
      }

      logSync(firstSync ? "Started, first sync for this account" : "Started");
      const { syncedIds, ...imports } = await syncImports({
        artworkRepository: indexedDbArtworkRepository,
        progressRepository: indexedDbProgressRepository,
        server: importServer,
      });
      client.invalidateQueries({ queryKey: artworkQueryKeys.descriptions });

      const importedPuzzles = await loadImportedPuzzles();
      const syncedImports = importedPuzzles.filter(({ id }) => syncedIds.includes(id));
      await syncProgress({
        firstSync,
        puzzles: [...LEVELS, ...syncedImports],
        repository: indexedDbProgressRepository,
        server: progressServer,
      });
      saveSyncedAccountId(userId);

      const { data: achievementCount, error } = await tryCatch(
        syncAchievements({ onUnlocked: showAchievementToast, server: achievementServer })
      );
      if (error) {
        logSync(`Achievements failed, trying again on the next sync: ${error.message}`);
      }

      client.invalidateQueries({ queryKey: achievementQueryKeys.all });
      logSync("Finished");

      return { ...imports, achievementCount, syncedImports };
    },
    queryKey: syncQueryKeys.account(userId),
    refetchOnReconnect: true,
    refetchOnWindowFocus: true,
    staleTime: 5000,
  });
}
