import { createHash } from "node:crypto";
import { mergeProgress } from "@/sync/merge-progress";
import type { ArtworkProgress, ProgressServer } from "@/sync/sync-progress";

export class MemoryProgressServer implements ProgressServer {
  readonly rows = new Map<string, ArtworkProgress>();
  uploads = 0;
  beforeSaveReturns: () => Promise<void> = () => Promise.resolve();

  get(artworkId: string) {
    return Promise.resolve(this.rows.get(artworkId));
  }

  list() {
    return Promise.resolve(
      [...this.rows.values()].map(({ paintedCells, ...row }) => ({
        ...row,
        paintedCellsHash: createHash("sha256").update(paintedCells).digest("hex"),
      }))
    );
  }

  async save(progress: ArtworkProgress) {
    this.uploads += 1;
    const stored = this.rows.get(progress.artworkId);
    const saved = { artworkId: progress.artworkId, ...(stored ? mergeProgress(stored, progress) : progress) };
    this.rows.set(progress.artworkId, saved);
    await this.beforeSaveReturns();
    return saved;
  }
}
