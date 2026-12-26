import type { ArtworkChange, ArtworkRepository } from "@/levels/imported-levels";
import type { StoredArtworkV1 } from "@/storage/colorwork-database";

export class MemoryArtworkRepository implements ArtworkRepository {
  readonly deletedIds = new Set<string>();
  readonly values = new Map<string, StoredArtworkV1>();

  delete(artworkId: string) {
    this.values.delete(artworkId);
    this.deletedIds.add(artworkId);
    return Promise.resolve();
  }

  forgetDeletion(artworkId: string) {
    this.deletedIds.delete(artworkId);
    return Promise.resolve();
  }

  get(artworkId: string) {
    const record = this.values.get(artworkId);
    return Promise.resolve(record ? structuredClone(record) : undefined);
  }

  getAll() {
    return Promise.resolve(Array.from(this.values.values(), (record) => structuredClone(record)));
  }

  getDeletedIds() {
    return Promise.resolve([...this.deletedIds]);
  }

  put(record: StoredArtworkV1) {
    this.values.set(record.id, structuredClone(record));
    return Promise.resolve();
  }

  async update(artworkId: string, change: ArtworkChange) {
    const record = this.deletedIds.has(artworkId) ? undefined : change(await this.get(artworkId));
    if (record) {
      await this.put(record);
    }
  }
}
