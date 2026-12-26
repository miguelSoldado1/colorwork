import { useQueryClient } from "@tanstack/react-query";
import { evaluateImportedPuzzleAchievements } from "@/achievements/process-achievements";
import { checkAndShowAchievementUnlocks } from "@/achievements/show-achievement-toast";
import Trash from "@/assets/icons/trash.svg?react";
import { deletePuzzleProgress } from "@/coloring/progress-storage";
import { deleteImportedPuzzle } from "@/levels/imported-levels";
import { artworkQueryKeys } from "@/query/artwork-queries";
import { syncQueryKeys } from "@/query/sync-queries";
import { ConfirmRow } from "./confirm-row";
import type { LevelDescription } from "@/levels/describe-level";

interface DeleteArtworkControlProps {
  level: LevelDescription;
  onDeleted: () => void;
}

export function DeleteArtworkControl({ level, onDeleted }: DeleteArtworkControlProps) {
  const queryClient = useQueryClient();

  async function deleteArtwork() {
    // The artwork goes first so a failed progress delete leaves an unreachable record, not a reset board.
    await deleteImportedPuzzle(level.puzzle.id);
    checkAndShowAchievementUnlocks(evaluateImportedPuzzleAchievements);
    await deletePuzzleProgress(level.puzzle.id);
  }

  async function refreshMenu() {
    queryClient.invalidateQueries({ queryKey: syncQueryKeys.all });
    await queryClient.invalidateQueries({ queryKey: artworkQueryKeys.descriptions });
    onDeleted();
  }

  return (
    <ConfirmRow
      confirmLabel="Yes, delete it"
      errorMessage="Couldn't delete this artwork. Try again."
      onConfirm={deleteArtwork}
      onDone={refreshMenu}
    >
      <Trash height={24} width={24} />
      Delete artwork
    </ConfirmRow>
  );
}
