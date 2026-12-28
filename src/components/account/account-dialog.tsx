import { useId } from "react";
import Close from "@/assets/icons/close.svg?react";
import { Button } from "@/components/ui/button";
import type { ReactNode, Ref } from "react";

interface AccountDialogProps {
  children: ReactNode;
  onClose?: () => void;
  ref: Ref<HTMLDialogElement>;
  title: string;
}

export function AccountDialog({ children, onClose, ref, title }: AccountDialogProps) {
  const titleId = useId();

  return (
    <dialog
      aria-labelledby={titleId}
      className="dialog-surface m-auto w-[min(23rem,calc(100%-1.5rem))] rounded-xl border border-border bg-card p-0 text-card-foreground shadow-[0_32px_90px_-24px_rgba(0,0,0,0.85)] backdrop:bg-background/75 backdrop:backdrop-blur-sm"
      closedby="any"
      onClose={onClose}
      ref={ref}
    >
      <form className="absolute top-2 right-2" method="dialog">
        {/* Keeps the email field from taking focus and opening the phone keyboard. */}
        <Button aria-label="Close" autoFocus size="icon" type="submit" variant="ghost">
          <Close height={24} width={24} />
        </Button>
      </form>
      <div className="px-6 pt-8 pb-6 text-center">
        <h2 className="mb-3 font-semibold text-xl leading-none" id={titleId}>
          {title}
        </h2>
        {children}
      </div>
    </dialog>
  );
}
