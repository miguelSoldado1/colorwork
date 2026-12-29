import { ignoreStorageErrors } from "@/storage/ignore-storage-errors";

const STORAGE_KEY = "color-byte:remembered-user:v1";

interface RememberedUser {
  email: string;
  id: string;
  sessionExpiresAt: number;
}

export function loadRememberedUser() {
  const stored: unknown = ignoreStorageErrors(() => JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null"));
  if (isRememberedUser(stored) && stored.sessionExpiresAt > Date.now()) {
    return stored;
  }

  clearRememberedUser();
}

export function saveRememberedUser(user: RememberedUser) {
  ignoreStorageErrors(() => localStorage.setItem(STORAGE_KEY, JSON.stringify(user)));
}

export function clearRememberedUser() {
  ignoreStorageErrors(() => localStorage.removeItem(STORAGE_KEY));
}

function isRememberedUser(value: unknown): value is RememberedUser {
  const user = value as Partial<RememberedUser> | null;
  return typeof user?.email === "string" && typeof user.id === "string" && typeof user.sessionExpiresAt === "number";
}
