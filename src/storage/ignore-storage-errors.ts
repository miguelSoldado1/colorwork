// Some privacy modes throw whenever localStorage is accessed.
export function ignoreStorageErrors<T>(accessStorage: () => T) {
  try {
    return accessStorage();
  } catch {
    return null;
  }
}
