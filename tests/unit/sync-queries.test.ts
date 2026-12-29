import { environmentManager, onlineManager, QueryClient, QueryObserver } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
import { syncQueryOptions } from "@/query/sync-queries";
import { getAccountSummary } from "@/server/functions/account-functions";
import { syncProgress } from "@/sync/sync-progress";
import { loadSyncedAccountId, saveSyncedAccountId } from "@/sync/synced-account";

vi.mock("@/achievements/show-achievement-toast", () => ({ showAchievementToast: vi.fn() }));
vi.mock("@/levels/imported-levels", () => ({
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
vi.mock("@/sync/sync-imports", () => ({ syncImports: () => Promise.resolve({ syncedIds: [] }) }));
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
