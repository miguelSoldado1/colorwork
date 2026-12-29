import { QueryClient } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
import { syncQueryOptions } from "@/query/sync-queries";
import { syncProgress } from "@/sync/sync-progress";
import { loadSyncedAccountId, saveSyncedAccountId } from "@/sync/synced-account";

vi.mock("@/achievements/show-achievement-toast", () => ({ showAchievementToast: vi.fn() }));
vi.mock("@/levels/imported-levels", () => ({
  indexedDbArtworkRepository: {},
  loadImportedPuzzles: () => Promise.resolve([]),
}));
vi.mock("@/server/functions/achievement-functions", () => ({}));
vi.mock("@/server/functions/import-functions", () => ({}));
vi.mock("@/server/functions/progress-functions", () => ({}));
vi.mock("@/sync/sync-achievements", () => ({ syncAchievements: () => Promise.resolve(0) }));
vi.mock("@/sync/sync-imports", () => ({ syncImports: () => Promise.resolve({ accountId: "ben", syncedIds: [] }) }));
vi.mock("@/sync/sync-progress", () => ({ syncProgress: vi.fn() }));

afterEach(() => {
  vi.unstubAllGlobals();
});

it("combines painting when the server is signed in to a different account than the page", async () => {
  const stored = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => stored.get(key) ?? null,
    removeItem: (key: string) => stored.delete(key),
    setItem: (key: string, value: string) => stored.set(key, value),
  });
  saveSyncedAccountId("ana");

  await new QueryClient().fetchQuery(syncQueryOptions("ana"));
  expect(syncProgress).toHaveBeenCalledWith(expect.objectContaining({ firstSync: true }));
  expect(loadSyncedAccountId()).toBe("ben");
});
