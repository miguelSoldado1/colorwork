import { trackPuzzleReset } from "@/analytics/posthog";
import Reload from "@/assets/icons/reload.svg?react";
import { restartPuzzleProgress } from "@/coloring/progress-storage";
import { ConfirmRow } from "./confirm-row";
import type { LevelDescription } from "@/levels/describe-level";

interface StartOverControlProps {
  level: LevelDescription;
}

export function StartOverControl({ level }: StartOverControlProps) {
  async function startOver() {
    await restartPuzzleProgress(level.puzzle);
    trackPuzzleReset({
      paintedCellsBeforeReset: level.paintedCount,
      puzzle: level.puzzle,
      source: level.source,
      surface: "menu",
    });
  }

  return (
    <ConfirmRow
      confirmLabel="Yes, clear it"
      disabled={!level.started}
      errorMessage="Couldn't clear the stored progress. Try again."
      onConfirm={startOver}
    >
      <Reload height={24} width={24} />
      Start over
    </ConfirmRow>
  );
}
