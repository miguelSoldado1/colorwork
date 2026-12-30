import { environmentManager, onlineManager, QueryClient, QueryObserver } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
import { forgetImportDeletions } from "@/levels/imported-levels";
import { syncQueryOptions } from "@/query/sync-queries";
import { getAccountSummary } from "@/server/functions/account-functions";
import { syncImports } from "@/sync/sync-imports";
import { syncProgress } from "@/sync/sync-progress";
import { loadSyncedAccountId, saveSyncedAccountId } from "@/sync/synced-account";

vi.mock("@/achievements/show-achievement-toast", () => ({ showAchievementToast: vi.fn() }));
vi.mock("@/levels/imported-levels", () => ({
  forgetImportDeletions: vi.fn(),
  indexedDbArtworkRepository: {},
  loadImportedPuzzles: () => Promise.resolve([]),
}));
vi.mock("@/server/functions/account-functions", () => ({
  getAccountSummary: vi.fn(() => Promise.resolve({ id: "ben" })),
}));
vi.mock("@/server/functions/achievement-functions", () => ({}));
vi.mock("@/server/functions/import-functions", () => ({}));
vi.mock("@/server/functions/progress-functions", () => ({}));
vi.mock("@/sync/sync-achievements", () => ({ syncAchievements: () => Promise.resolve(0) }));
vi.mock("@/sync/sync-imports", () => ({ syncImports: vi.fn(() => Promise.resolve({ syncedIds: [] })) }));
vi.mock("@/sync/sync-progress", () => ({ syncProgress: vi.fn() }));

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function stubLocalStorage() {
  const stored = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => stored.get(key) ?? null,
    removeItem: (key: string) => stored.delete(key),
    setItem: (key: string, value: string) => stored.set(key, value),
  });
}

it("treats an account as new to the browser only when a different account synced last", async () => {
  stubLocalStorage();
  saveSyncedAccountId("ana");

  await new QueryClient().fetchQuery(syncQueryOptions("ana"));
  expect(forgetImportDeletions).toHaveBeenCalledBefore(vi.mocked(syncImports));
  expect(syncProgress).toHaveBeenCalledWith(expect.objectContaining({ firstSync: true }));
  expect(loadSyncedAccountId()).toBe("ben");

  await new QueryClient().fetchQuery(syncQueryOptions("ben"));
  expect(forgetImportDeletions).toHaveBeenCalledTimes(1);
});

it("forgets the previous account even when the new account's first sync fails", async () => {
  stubLocalStorage();
  saveSyncedAccountId("ana");
  vi.mocked(getAccountSummary).mockRejectedValueOnce(new Error("Server unreachable"));

  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  await expect(client.fetchQuery(syncQueryOptions("ben"))).rejects.toThrow("Server unreachable");
  expect(loadSyncedAccountId()).toBeNull();
});

it("waits longer after each failed sync and stops once one succeeds", async () => {
  const MINUTE = 60_000;
  vi.useFakeTimers();
  environmentManager.setIsServer(() => false);
  vi.mocked(getAccountSummary)
    .mockClear()
    .mockRejectedValueOnce(new Error("Server unreachable"))
    .mockRejectedValueOnce(new Error("Server unreachable"));

  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const stopSyncing = new QueryObserver(client, syncQueryOptions("ana")).subscribe(() => undefined);

  await vi.advanceTimersByTimeAsync(MINUTE - 1);
  expect(getAccountSummary).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(1);
  expect(getAccountSummary).toHaveBeenCalledTimes(2);

  await vi.advanceTimersByTimeAsync(2 * MINUTE - 1);
  expect(getAccountSummary).toHaveBeenCalledTimes(2);
  await vi.advanceTimersByTimeAsync(1);
  expect(getAccountSummary).toHaveBeenCalledTimes(3);

  await vi.advanceTimersByTimeAsync(60 * MINUTE);
  expect(getAccountSummary).toHaveBeenCalledTimes(3);
  stopSyncing();
});

it("syncs on reconnecting even when the last sync was moments ago", async () => {
  vi.mocked(getAccountSummary).mockClear();
  const client = new QueryClient();
  client.mount();
  const stopSyncing = new QueryObserver(client, syncQueryOptions("ana")).subscribe(() => undefined);
  await vi.waitFor(() => expect(client.isFetching()).toBe(0));
  expect(getAccountSummary).toHaveBeenCalledTimes(1);

  onlineManager.setOnline(false);
  onlineManager.setOnline(true);
  await vi.waitFor(() => expect(getAccountSummary).toHaveBeenCalledTimes(2));

  stopSyncing();
  client.unmount();
});
