import { trackPuzzleReset } from "@/analytics/posthog";
import Reload from "@/assets/icons/reload.svg?react";
import { restartPuzzleProgress } from "@/coloring/progress-storage";
import { Button } from "@/components/ui/button";
import { useConfirmAction } from "@/components/ui/use-confirm-action";
import { CONFIRM_LAYER } from "./confirm-layer";
import type { LevelDescription } from "@/levels/describe-level";

interface StartOverControlProps {
  level: LevelDescription;
}

export function StartOverControl({ level }: StartOverControlProps) {
  const { cancelProps, confirmationProps, confirming, confirmProps, failed, rootProps, triggerProps } =
    useConfirmAction({
      onConfirm: async () => {
        await restartPuzzleProgress(level.puzzle);
        trackPuzzleReset({
          paintedCellsBeforeReset: level.paintedCount,
          puzzle: level.puzzle,
          source: level.source,
          surface: "menu",
        });
      },
    });

  return (
    <div className="grid *:col-start-1 *:row-start-1" {...rootProps}>
      <div className={CONFIRM_LAYER} data-hidden={confirming}>
        <Button
          className="w-full"
          disabled={!level.started}
          tabIndex={confirming ? -1 : undefined}
          variant="destructiveGhost"
          {...triggerProps}
        >
          <Reload height={24} width={24} />
          Start over
        </Button>
      </div>

      <div className={`flex gap-2 ${CONFIRM_LAYER}`} data-hidden={!confirming} {...confirmationProps}>
        <Button className="flex-1" tabIndex={confirming ? undefined : -1} {...cancelProps}>
          Cancel
        </Button>
        <Button className="flex-1" tabIndex={confirming ? undefined : -1} variant="destructive" {...confirmProps}>
          Yes, clear it
        </Button>
      </div>
      {failed ? (
        <p className="col-start-1 row-start-2 mt-2 text-destructive text-xs" role="alert">
          Couldn&apos;t clear the stored progress. Try again.
        </p>
      ) : null}
    </div>
  );
}
