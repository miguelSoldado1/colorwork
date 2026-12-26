import { queryOptions } from "@tanstack/react-query";
import { reconcileAchievements } from "@/achievements/process-achievements";
import { loadArtworkDescriptions } from "@/query/artwork-queries";

export const achievementQueryKeys = {
  all: ["achievements"] as const,
};

export function achievementStateQueryOptions() {
  return queryOptions({
    queryFn: async () => {
      const levels = await loadArtworkDescriptions();
      const completedPuzzles = levels
        .filter((level) => level.finished)
        .map((level) => ({ artworkId: level.puzzle.id, source: level.source }));

      const { state } = await reconcileAchievements(completedPuzzles);
      return state;
    },
    queryKey: achievementQueryKeys.all,
    staleTime: 0,
  });
}
