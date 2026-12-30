import { queryOptions } from "@tanstack/react-query";
import { showAchievementToast } from "@/achievements/show-achievement-toast";
import { indexedDbProgressRepository } from "@/coloring/progress-storage";
import { forgetImportDeletions, indexedDbArtworkRepository, loadImportedPuzzles } from "@/levels/imported-levels";
import { LEVELS } from "@/levels/level-catalog";
import { tryCatch } from "@/lib/try-catch";
import { getAccountSummary } from "@/server/functions/account-functions";
import { saveAchievements } from "@/server/functions/achievement-functions";
import { deleteImport, getImport, saveImport } from "@/server/functions/import-functions";
import { getProgress, saveProgress } from "@/server/functions/progress-functions";
import { syncAchievements } from "@/sync/sync-achievements";
import { syncImports } from "@/sync/sync-imports";
import { syncProgress } from "@/sync/sync-progress";
import { clearSyncedAccountId, loadSyncedAccountId, saveSyncedAccountId } from "@/sync/synced-account";
import { achievementQueryKeys } from "./achievement-queries";
import { artworkQueryKeys } from "./artwork-queries";
import type { AchievementServer } from "@/sync/sync-achievements";
import type { ImportServer } from "@/sync/sync-imports";
import type { ProgressServer } from "@/sync/sync-progress";

const FIRST_RETRY_DELAY = 60_000;
const LONGEST_RETRY_DELAY = 30 * 60_000;

const achievementServer: AchievementServer = {
  save: (achievements) => saveAchievements({ data: achievements }),
};

const importServer: ImportServer = {
  delete: (artworkId) => deleteImport({ data: { artworkId } }),
  get: (artworkId) => getImport({ data: { artworkId } }),
  save: (artwork) => saveImport({ data: artwork }),
};

const progressServer: ProgressServer = {
  get: (artworkId) => getProgress({ data: { artworkId } }),
  save: (progress) => saveProgress({ data: progress }),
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

      if (loadSyncedAccountId() !== userId) {
        clearSyncedAccountId();
      }

      const account = await getAccountSummary();

      const firstSync = loadSyncedAccountId() !== account.id;
      if (firstSync) {
        clearSyncedAccountId();
        await forgetImportDeletions();
      }

      const { syncedIds, ...imports } = await syncImports({
        artworkRepository: indexedDbArtworkRepository,
        importLimit: account.importLimit,
        imports: account.imports,
        progressRepository: indexedDbProgressRepository,
        server: importServer,
      });
      client.invalidateQueries({ queryKey: artworkQueryKeys.descriptions });

      const importedPuzzles = await loadImportedPuzzles();
      const syncedImports = importedPuzzles.filter(({ id }) => syncedIds.includes(id));
      await syncProgress({
        accountProgress: account.progress,
        firstSync,
        puzzles: [...LEVELS, ...syncedImports],
        repository: indexedDbProgressRepository,
        server: progressServer,
      });
      saveSyncedAccountId(account.id);

      const { data: achievementCount } = await tryCatch(
        syncAchievements({ account, onUnlocked: showAchievementToast, server: achievementServer })
      );
      client.invalidateQueries({ queryKey: achievementQueryKeys.all });

      return { ...imports, achievementCount, syncedImports };
    },
    queryKey: syncQueryKeys.account(userId),
    refetchInterval: ({ state }) =>
      state.status === "error" && Math.min(FIRST_RETRY_DELAY * 2 ** (state.errorUpdateCount - 1), LONGEST_RETRY_DELAY),
    refetchOnReconnect: "always",
    refetchOnWindowFocus: true,
    staleTime: 60_000,
  });
}
