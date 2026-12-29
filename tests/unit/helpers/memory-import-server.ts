import type { AccountImport, ImportServer, ImportSummary } from "@/sync/sync-imports";

export class MemoryImportServer implements ImportServer {
  readonly deletedIds = new Set<string>();
  readonly rows = new Map<string, AccountImport>();
  importLimit = 5;
  saves: string[] = [];

  delete(artworkId: string) {
    this.rows.delete(artworkId);
    this.deletedIds.add(artworkId);
    return Promise.resolve();
  }

  get(artworkId: string) {
    return Promise.resolve(this.rows.get(artworkId));
  }

  list() {
    const imports: ImportSummary[] = [
      ...Array.from(this.rows.values(), ({ id, name, updatedAt }) => ({ deletedAt: null, id, name, updatedAt })),
      ...Array.from(this.deletedIds, (id) => ({ deletedAt: new Date(), id, name: null, updatedAt: new Date(0) })),
    ];
    return Promise.resolve({ accountId: "player", importLimit: this.importLimit, imports });
  }

  save(artwork: AccountImport): Promise<ImportSummary | undefined> {
    this.saves.push(artwork.id);
    if (!this.rows.has(artwork.id) && this.rows.size >= this.importLimit) {
      return Promise.resolve(undefined);
    }

    this.rows.set(artwork.id, artwork);
    const { id, name, updatedAt } = artwork;
    return Promise.resolve({ deletedAt: null, id, name, updatedAt });
  }
}
