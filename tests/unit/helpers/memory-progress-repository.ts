import type { ProgressChange, ProgressRepository } from "@/coloring/progress-storage";
import type { StoredProgressV1 } from "@/storage/colorwork-database";

export class MemoryProgressRepository implements ProgressRepository {
  readonly values = new Map<string, StoredProgressV1>();
  failWrites: boolean;
  writeAttempts = 0;

  constructor() {
    this.failWrites = false;
  }

  delete(artworkId: string) {
    this.values.delete(artworkId);
    return Promise.resolve();
  }

  get(artworkId: string) {
    const record = this.values.get(artworkId);
    return Promise.resolve(record ? structuredClone(record) : undefined);
  }

  put(record: StoredProgressV1) {
    this.writeAttempts += 1;
    if (this.failWrites) {
      return Promise.reject(new DOMException("Storage is unavailable", "QuotaExceededError"));
    }

    this.values.set(record.artworkId, structuredClone(record));
    return Promise.resolve();
  }

  async update(artworkId: string, change: ProgressChange) {
    const record = change(await this.get(artworkId));
    if (record) {
      await this.put(record);
    }

    return record;
  }
}
