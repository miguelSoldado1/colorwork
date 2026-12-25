import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { subscribeToStoredProgress } from "@/coloring/progress-storage";
import { logSync } from "@/debug/log-sync";
import { authClient } from "@/lib/auth-client";
import { progressSyncQueryOptions } from "@/query/sync-queries";
import { saveProgress } from "@/server/functions/progress-functions";
import { saveProgressWhenHidden } from "./save-progress-when-hidden";

const SYNC_DELAY = 5 * 60_000;

export function BackgroundSync() {
  const { data: session } = authClient.useSession();
  const userId = session?.user.id;

  const { refetch } = useQuery(progressSyncQueryOptions(userId));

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
