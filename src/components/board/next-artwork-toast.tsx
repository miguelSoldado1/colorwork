import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import ArrowLeft from "@/assets/icons/arrow-left.svg?react";
import { LevelPreview } from "@/components/levels/level-preview";
import { toastLinkProps } from "@/components/ui/toast-link-props";
import type { LevelDescription } from "@/levels/describe-level";

export const NEXT_ARTWORK_TOAST_ID = "next-artwork";

export function showNextArtworkToast(level: LevelDescription) {
  toast(
    <Link
      className="group flex min-w-0 select-none items-start gap-3 after:absolute after:inset-0 focus-visible:outline-none"
      params={{ levelId: level.puzzle.id }}
      to="/play/$levelId"
      {...toastLinkProps(() => NEXT_ARTWORK_TOAST_ID)}
    >
      <LevelPreview
        className="size-10 shrink-0 overflow-hidden rounded-sm bg-canvas ring-1 ring-border"
        colored
        puzzle={level.puzzle}
      />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-primary text-xs leading-none">Up next</span>
        <span className="mt-1.5 truncate font-semibold text-[15px] leading-tight">{level.puzzle.name}</span>
        <span className="mt-1 text-muted-foreground text-xs leading-snug">
          {level.started ? "Pick up where you left off on this one." : "A fresh canvas, ready when you are."}
        </span>
      </span>
      <ArrowLeft
        className="mt-3.5 shrink-0 -scale-x-100 text-muted-foreground transition-colors duration-200 ease-out group-hover:text-foreground"
        height={12}
        width={12}
      />
    </Link>,
    { className: "link-toast", duration: Number.POSITIVE_INFINITY, id: NEXT_ARTWORK_TOAST_ID }
  );
}
