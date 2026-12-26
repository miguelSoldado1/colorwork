import { ignoreStorageErrors } from "@/storage/ignore-storage-errors";

const STORAGE_KEY = "color-byte:synced-account:v1";

export function loadSyncedAccountId() {
  return ignoreStorageErrors(() => localStorage.getItem(STORAGE_KEY));
}

export function saveSyncedAccountId(userId: string) {
  ignoreStorageErrors(() => localStorage.setItem(STORAGE_KEY, userId));
}

export function clearSyncedAccountId() {
  ignoreStorageErrors(() => localStorage.removeItem(STORAGE_KEY));
}
