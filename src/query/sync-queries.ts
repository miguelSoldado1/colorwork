import { queryOptions } from "@tanstack/react-query";
import { indexedDbProgressRepository } from "@/coloring/progress-storage";
import { logSync } from "@/debug/log-sync";
import { LEVELS } from "@/levels/level-catalog";
import { getProgress, listProgress, saveProgress } from "@/server/functions/progress-functions";
import { syncProgress } from "@/sync/sync-progress";
import { clearSyncedAccountId, loadSyncedAccountId, saveSyncedAccountId } from "@/sync/synced-account";
import type { ProgressServer } from "@/sync/sync-progress";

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

export function progressSyncQueryOptions(userId: string | undefined) {
  return queryOptions({
    enabled: userId !== undefined,
    networkMode: "online",
    queryFn: async () => {
      if (!userId) {
        return null;
      }

      const firstSync = loadSyncedAccountId() !== userId;
      if (firstSync) {
        clearSyncedAccountId();
      }

      logSync(firstSync ? "Started, first sync for this account" : "Started");
      await syncProgress({
        firstSync,
        puzzles: LEVELS,
        repository: indexedDbProgressRepository,
        server: progressServer,
      });
      saveSyncedAccountId(userId);
      logSync("Finished");
      return null;
    },
    queryKey: ["progress-sync", userId],
    refetchOnReconnect: true,
    refetchOnWindowFocus: true,
    staleTime: 5000,
  });
}
