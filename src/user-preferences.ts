import { ignoreStorageErrors } from "@/storage/ignore-storage-errors";

const STORAGE_KEY = "color-byte:preferences:v1";

interface UserPreferences {
  showGrid: boolean;
  showNumbers: boolean;
}

const DEFAULT_USER_PREFERENCES: UserPreferences = {
  showGrid: true,
  showNumbers: false,
};

export function loadUserPreferences() {
  const stored: unknown = ignoreStorageErrors(() => JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null"));
  return isUserPreferences(stored) ? stored : DEFAULT_USER_PREFERENCES;
}

export function saveUserPreferences(preferences: UserPreferences) {
  ignoreStorageErrors(() => localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences)));
}

function isUserPreferences(value: unknown): value is UserPreferences {
  const record = value as Partial<UserPreferences> | null;
  return typeof record?.showGrid === "boolean" && typeof record.showNumbers === "boolean";
}
