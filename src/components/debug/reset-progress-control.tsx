import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { clearAchievementHistory } from "@/achievements/achievement-storage";
import Trash from "@/assets/icons/trash.svg?react";
import { clearAllPuzzleProgress } from "@/coloring/progress-storage";
import { Button } from "@/components/ui/button";
import { clearImportedPuzzles } from "@/levels/imported-levels";
import { tryCatch } from "@/lib/try-catch";
import { artworkQueryKeys } from "@/query/artwork-queries";

export function ResetProgressControl() {
  const queryClient = useQueryClient();
  const [resetting, setResetting] = useState(false);
  const [error, setError] = useState("");

  async function resetProgress() {
    setResetting(true);
    setError("");

    const resetResult = await tryCatch(
      Promise.all([clearImportedPuzzles(), clearAllPuzzleProgress(), clearAchievementHistory()])
    );

    if (resetResult.error) {
      setError("Couldn't reset everything.");
    }

    await queryClient.invalidateQueries({ queryKey: artworkQueryKeys.all });
    setResetting(false);
  }

  return (
    <div className="flex min-w-0 items-center justify-between gap-4 rounded-xl border border-border border-dashed py-1 pr-1 pl-4">
      <p className="min-w-0 text-muted-foreground text-xs" role={error ? "alert" : undefined}>
        {error ? <span className="text-destructive">{error}</span> : "Debug"}
      </p>
      <Button
        aria-busy={resetting}
        className="shrink-0 whitespace-nowrap"
        disabled={resetting}
        onClick={resetProgress}
        size="compact"
        variant="destructiveGhost"
      >
        <Trash aria-hidden className="shrink-0" height={24} width={24} />
        Reset everything
      </Button>
    </div>
  );
}
