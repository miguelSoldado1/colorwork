import { ignoreStorageErrors } from "@/storage/ignore-storage-errors";

const STORAGE_KEY = "color-byte:last-painted-artwork:v1";

export function loadLastPaintedArtworkId() {
  return ignoreStorageErrors(() => localStorage.getItem(STORAGE_KEY));
}

export function saveLastPaintedArtworkId(artworkId: string) {
  ignoreStorageErrors(() => localStorage.setItem(STORAGE_KEY, artworkId));
}
