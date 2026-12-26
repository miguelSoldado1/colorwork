import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { loadUserPreferences, saveUserPreferences } from "@/user-preferences";

class MemoryStorage {
  readonly values = new Map<string, string>();
  failReads: boolean;
  failWrites: boolean;

  constructor() {
    this.failReads = false;
    this.failWrites = false;
  }

  getItem(key: string) {
    if (this.failReads) {
      throw new DOMException("Storage is unavailable", "SecurityError");
    }
    return this.values.get(key) ?? null;
  }

  setItem(key: string, value: string) {
    if (this.failWrites) {
      throw new DOMException("Storage is unavailable", "QuotaExceededError");
    }
    this.values.set(key, value);
  }
}

let storage: MemoryStorage;

beforeEach(() => {
  storage = new MemoryStorage();
  vi.stubGlobal("localStorage", storage);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("user preferences", () => {
  it("uses the board defaults when nothing has been stored", () => {
    expect(loadUserPreferences()).toEqual({
      showGrid: true,
      showNumbers: false,
    });
  });

  it("round-trips grid and number visibility", () => {
    const preferences = { showGrid: false, showNumbers: true };

    saveUserPreferences(preferences);
    expect(loadUserPreferences()).toEqual(preferences);
  });

  it.each([
    JSON.stringify({ showGrid: false }),
    "not json",
  ])("falls back to defaults for the malformed record %s", (record) => {
    storage.values.set("color-byte:preferences:v1", record);

    expect(loadUserPreferences()).toEqual({
      showGrid: true,
      showNumbers: false,
    });
  });

  it("handles inaccessible storage without breaking the board", () => {
    storage.failReads = true;

    expect(loadUserPreferences()).toEqual({
      showGrid: true,
      showNumbers: false,
    });

    storage.failWrites = true;
    expect(() => saveUserPreferences({ showGrid: false, showNumbers: true })).not.toThrow();
  });
});
