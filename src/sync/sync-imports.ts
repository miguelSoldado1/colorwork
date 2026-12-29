import { deletePuzzleProgress } from "@/coloring/progress-storage";
import { constrainArtworkName } from "@/levels/artwork-name";
import { loadImportedArtworks } from "@/levels/imported-levels";
import type { ProgressRepository } from "@/coloring/progress-storage";
import type { ArtworkRepository } from "@/levels/imported-levels";
import type { StoredArtworkV1 } from "@/storage/colorwork-database";

export interface AccountImport {
  createdAt: Date;
  height: number;
  id: string;
  name: string;
  palette: string[];
  targetPixels: Uint8Array;
  updatedAt: Date;
  width: number;
}

export interface ImportSummary {
  deletedAt: Date | null;
  id: string;
  name: string | null;
  updatedAt: Date;
}

export interface ImportServer {
  delete: (artworkId: string) => Promise<void>;
  get: (artworkId: string) => Promise<AccountImport | undefined>;
  list: () => Promise<{ accountId: string; importLimit: number; imports: ImportSummary[] }>;
  save: (artwork: AccountImport) => Promise<ImportSummary | undefined>;
}

interface SyncImportsOptions {
  artworkRepository: ArtworkRepository;
  progressRepository: ProgressRepository;
  server: ImportServer;
}

export async function syncImports({ artworkRepository, progressRepository, server }: SyncImportsOptions) {
  const { accountId, importLimit, imports } = await server.list();
  const accountImports = new Map(imports.map((summary) => [summary.id, summary]));

  async function removeFromBrowser(artworkId: string) {
    await artworkRepository.delete(artworkId);
    await deletePuzzleProgress(artworkId, progressRepository);
    await artworkRepository.forgetDeletion(artworkId);
  }

  async function sendDeletion(artworkId: string) {
    const summary = accountImports.get(artworkId);
    if (!summary) {
      return;
    }

    if (isActive(summary)) {
      await server.delete(artworkId);
    }
    accountImports.delete(artworkId);
    await removeFromBrowser(artworkId);
  }

  async function applyToBrowser({ deletedAt, id, name, updatedAt }: ImportSummary) {
    if (deletedAt || name === null) {
      return removeFromBrowser(id);
    }

    await artworkRepository.update(id, (stored) => {
      const isNewerName = stored && updatedAt.getTime() > stored.updatedAt;
      return isNewerName ? { ...stored, name, updatedAt: updatedAt.getTime() } : undefined;
    });
  }

  async function download(artworkId: string) {
    const downloaded = await server.get(artworkId);
    if (downloaded) {
      await artworkRepository.update(artworkId, (stored) => stored ?? toStoredArtwork(downloaded));
    }
  }

  async function upload(artwork: StoredArtworkV1) {
    const saved = await server.save(toAccountImport(artwork));
    if (saved) {
      await applyToBrowser(saved);
    }
    return saved;
  }

  const deletedInBrowser = await artworkRepository.getDeletedIds();
  await Promise.all(deletedInBrowser.map(sendDeletion));

  const browserArtworks = await loadImportedArtworks(artworkRepository);
  const browserArtworksById = new Map(browserArtworks.map((artwork) => [artwork.id, artwork]));

  async function syncAccountImport(summary: ImportSummary) {
    const stored = browserArtworksById.get(summary.id);
    if (!(stored || summary.deletedAt)) {
      await download(summary.id);
      return summary;
    }

    const renamedInBrowser = stored && !summary.deletedAt && stored.updatedAt > summary.updatedAt.getTime();
    if (renamedInBrowser) {
      return (await upload(stored)) ?? summary;
    }

    if (stored) {
      await applyToBrowser(summary);
    }
    return summary;
  }

  const accountSummaries = await Promise.all(Array.from(accountImports.values(), syncAccountImport));

  const freeSlots = Math.max(0, importLimit - accountSummaries.filter(isActive).length);
  const newArtworks = browserArtworks.filter(({ id }) => !accountImports.has(id));
  const uploads = await Promise.all(newArtworks.slice(0, freeSlots).map(upload));

  const latest = [...accountSummaries, ...uploads.filter((saved) => saved !== undefined)];
  return {
    accountId,
    deletedIds: latest.filter((summary) => !isActive(summary)).map(({ id }) => id),
    importLimit,
    syncedIds: latest.filter(isActive).map(({ id }) => id),
    unsyncedIds: newArtworks.filter((_artwork, index) => !uploads[index]).map(({ id }) => id),
  };
}

function isActive({ deletedAt }: ImportSummary) {
  return deletedAt === null;
}

function toAccountImport({ createdAt, height, id, name, palette, targetPixels, updatedAt, width }: StoredArtworkV1) {
  return {
    createdAt: new Date(createdAt),
    height,
    id,
    name: constrainArtworkName(name),
    palette,
    targetPixels,
    updatedAt: new Date(updatedAt),
    width,
  };
}

function toStoredArtwork({ createdAt, updatedAt, ...artwork }: AccountImport): StoredArtworkV1 {
  return { ...artwork, createdAt: createdAt.getTime(), updatedAt: updatedAt.getTime(), version: 1 };
}
