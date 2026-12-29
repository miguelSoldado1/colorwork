import { environmentManager, QueryClient, QueryObserver } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
import { syncQueryOptions } from "@/query/sync-queries";
import { syncImports } from "@/sync/sync-imports";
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
vi.mock("@/sync/sync-imports", () => ({
  syncImports: vi.fn(() => Promise.resolve({ accountId: "ben", syncedIds: [] })),
}));
vi.mock("@/sync/sync-progress", () => ({ syncProgress: vi.fn() }));

afterEach(() => {
  vi.useRealTimers();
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

it("waits longer after each failed sync and stops once one succeeds", async () => {
  const MINUTE = 60_000;
  vi.useFakeTimers();
  environmentManager.setIsServer(() => false);
  vi.mocked(syncImports)
    .mockClear()
    .mockRejectedValueOnce(new Error("Server unreachable"))
    .mockRejectedValueOnce(new Error("Server unreachable"));

  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const stopSyncing = new QueryObserver(client, syncQueryOptions("ana")).subscribe(() => undefined);

  await vi.advanceTimersByTimeAsync(MINUTE - 1);
  expect(syncImports).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(1);
  expect(syncImports).toHaveBeenCalledTimes(2);

  await vi.advanceTimersByTimeAsync(2 * MINUTE - 1);
  expect(syncImports).toHaveBeenCalledTimes(2);
  await vi.advanceTimersByTimeAsync(1);
  expect(syncImports).toHaveBeenCalledTimes(3);

  await vi.advanceTimersByTimeAsync(60 * MINUTE);
  expect(syncImports).toHaveBeenCalledTimes(3);
  stopSyncing();
});
