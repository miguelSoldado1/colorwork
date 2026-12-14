import Close from "@/assets/icons/close.svg?react";
import { Button } from "@/components/ui/button";
import type { ReactNode } from "react";

interface ImportDialogHeaderProps {
  onCancel: () => void;
}

export function ImportDialogHeader({ onCancel }: ImportDialogHeaderProps) {
  return (
    <div className="shrink-0 border-border border-b px-4 py-3 sm:px-6 sm:py-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-[10px] text-muted-foreground uppercase tracking-[0.2em] max-sm:hidden">New artwork</p>
          <h2 className="text-xl sm:mt-1 sm:text-2xl" id="import-title">
            Tune your pixel grid
          </h2>
          <p className="text-muted-foreground text-xs" id="import-description">
            Processed in this browser. Your image and progress stay on this device.
          </p>
        </div>
        <Button aria-label="Cancel image import" className="shrink-0" onClick={onCancel} size="icon" variant="ghost">
          <Close height={24} width={24} />
        </Button>
      </div>
    </div>
  );
}

interface ImportDialogBodyProps {
  children: ReactNode;
  className?: string;
}

export function ImportDialogBody({ children, className }: ImportDialogBodyProps) {
  return (
    <div className="min-h-0 flex-1 overflow-y-auto sm:overflow-hidden">
      <div className={`grid gap-4 p-4 sm:h-full sm:gap-6 sm:p-6 ${className ?? ""}`}>{children}</div>
    </div>
  );
}

export function ImportDialogFooter({ children }: { children: ReactNode }) {
  return (
    <div className="flex shrink-0 flex-wrap justify-end gap-3 border-border border-t px-4 py-3 sm:px-6 sm:py-4">
      {children}
    </div>
  );
}
