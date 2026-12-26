import { Button } from "@/components/ui/button";
import { useConfirmAction } from "@/components/ui/use-confirm-action";
import { CONFIRM_LAYER } from "./confirm-layer";
import type { ReactNode } from "react";

interface ConfirmRowProps {
  children: ReactNode;
  confirmLabel: string;
  disabled?: boolean;
  errorMessage: string;
  onConfirm: () => Promise<void>;
  onDone?: () => Promise<void>;
}

export function ConfirmRow({ children, confirmLabel, disabled, errorMessage, onConfirm, onDone }: ConfirmRowProps) {
  const { cancelProps, confirmationProps, confirming, confirmProps, failed, rootProps, triggerProps } =
    useConfirmAction({ onConfirm, onDone });

  return (
    <div className="grid *:col-start-1 *:row-start-1" {...rootProps}>
      <div className={CONFIRM_LAYER} data-hidden={confirming}>
        <Button
          className="w-full"
          disabled={disabled}
          tabIndex={confirming ? -1 : undefined}
          variant="destructiveGhost"
          {...triggerProps}
        >
          {children}
        </Button>
      </div>

      <div className={`flex gap-2 ${CONFIRM_LAYER}`} data-hidden={!confirming} {...confirmationProps}>
        <Button className="flex-1" tabIndex={confirming ? undefined : -1} {...cancelProps}>
          Cancel
        </Button>
        <Button className="flex-1" tabIndex={confirming ? undefined : -1} variant="destructive" {...confirmProps}>
          {confirmLabel}
        </Button>
      </div>
      {failed ? (
        <p className="col-start-1 row-start-2 mt-2 text-destructive text-xs" role="alert">
          {errorMessage}
        </p>
      ) : null}
    </div>
  );
}
