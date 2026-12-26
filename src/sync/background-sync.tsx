import { useQuery } from "@tanstack/react-query";
import { useEffect, useEffectEvent } from "react";
import { subscribeToStoredProgress } from "@/coloring/progress-storage";
import { logSync } from "@/debug/log-sync";
import { findLevel } from "@/levels/level-catalog";
import { authClient } from "@/lib/auth-client";
import { syncQueryOptions } from "@/query/sync-queries";
import { saveProgress } from "@/server/functions/progress-functions";
import { saveProgressWhenHidden } from "./save-progress-when-hidden";

const SYNC_DELAY = 5 * 60_000;

export function BackgroundSync() {
  const { data: session } = authClient.useSession();
  const userId = session?.user.id;

  const { data: syncResult, refetch } = useQuery(syncQueryOptions(userId));

  const findSyncedPuzzle = useEffectEvent(
    (artworkId: string) => findLevel(artworkId) ?? syncResult?.syncedImports.find(({ id }) => id === artworkId)
  );

  useEffect(() => {
    if (!userId) {
      return;
    }

    let timer: ReturnType<typeof setTimeout> | undefined;

    const unsubscribe = subscribeToStoredProgress(() => {
      if (timer === undefined) {
        timer = setTimeout(() => {
          timer = undefined;
          refetch();
        }, SYNC_DELAY);
      }
    });
    const stopSavingWhenHidden = saveProgressWhenHidden({
      findSyncedPuzzle,
      save: (progress) => {
        logSync(`Uploading ${progress.artworkId} because the page was hidden`);
        return saveProgress({ data: progress, fetch: (url, init) => fetch(url, { ...init, keepalive: true }) });
      },
      sync: refetch,
      userId,
    });

    return () => {
      clearTimeout(timer);
      unsubscribe();
      stopSavingWhenHidden();
    };
  }, [refetch, userId]);

  return null;
}
