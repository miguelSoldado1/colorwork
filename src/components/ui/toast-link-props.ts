import { toast } from "sonner";
import type { MouseEvent, PointerEvent } from "react";

const TAP_SLOP = 8;

export function toastLinkProps(getToastId: () => number | string) {
  let pressOrigin: { x: number; y: number } | null = null;

  return {
    draggable: false,
    onClick(event: MouseEvent<HTMLAnchorElement>) {
      const dragged =
        event.detail !== 0 &&
        pressOrigin !== null &&
        Math.hypot(event.clientX - pressOrigin.x, event.clientY - pressOrigin.y) > TAP_SLOP;

      pressOrigin = null;

      if (dragged) {
        event.preventDefault();
        return;
      }

      toast.dismiss(getToastId());
    },
    onPointerDown(event: PointerEvent<HTMLAnchorElement>) {
      pressOrigin = { x: event.clientX, y: event.clientY };
    },
  };
}
