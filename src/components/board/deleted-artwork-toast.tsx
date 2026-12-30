import { toast } from "sonner";
import Trash from "@/assets/icons/trash.svg?react";

export function showDeletedArtworkToast(artworkName: string) {
  toast(<span className="block font-semibold text-[15px] leading-tight">Artwork deleted</span>, {
    description: `${artworkName} was deleted on another device.`,
    duration: 6000,
    icon: (
      <span className="grid size-10 place-items-center rounded-sm border border-border bg-foreground/4 text-muted-foreground">
        <Trash height={24} width={24} />
      </span>
    ),
    id: "deleted-artwork",
  });
}
