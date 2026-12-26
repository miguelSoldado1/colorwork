import { beforeEach, describe, expect, it, vi } from "vitest";
import { indexedDbAchievementRepository } from "@/achievements/achievement-storage";
import { syncAchievements } from "@/sync/sync-achievements";
import { MemoryAchievementRepository } from "./helpers/memory-achievement-repository";
import type { AccountAchievements } from "@/sync/sync-achievements";

vi.mock("@/analytics/posthog", () => ({ trackAchievementUnlocked: vi.fn() }));

let account: AccountAchievements;
let browser: MemoryAchievementRepository;
let toasts: string[];
const save = vi.fn((_achievements: AccountAchievements) => Promise.resolve());

beforeEach(() => {
  account = { completions: [], unlocks: [] };
  browser = new MemoryAchievementRepository();
  toasts = [];
  save.mockClear();
  vi.spyOn(Date, "now").mockReturnValue(9000);
  vi.spyOn(indexedDbAchievementRepository, "update").mockImplementation(browser.update.bind(browser));
});

function finishInBrowser(artworkId: string) {
  browser.completedPuzzles.set(artworkId, { artworkId, source: "catalog", version: 1 });
}

function finishInAccount(artworkId: string) {
  account.completions.push({ artworkId, source: "catalog" });
}

function unlockInBrowser(achievementId: string, unlockedAt: number) {
  browser.unlockedAchievements.set(achievementId, { achievementId, unlockedAt, version: 1 });
}

function unlockInAccount(achievementId: string, unlockedAt: number) {
  account.unlocks.push({ achievementId, unlockedAt: new Date(unlockedAt) });
}

function sync() {
  return syncAchievements({
    onUnlocked: ({ id }) => toasts.push(id),
    server: { list: () => Promise.resolve(account), save },
  });
}

describe("syncAchievements", () => {
  it("brings awards to a new device with their dates and no toast", async () => {
    finishInAccount("gobbo");
    unlockInAccount("first-finish", 1000);

    await sync();

    expect(browser.completedPuzzles.has("gobbo")).toBe(true);
    expect(browser.unlockedAchievements.get("first-finish")?.unlockedAt).toBe(1000);
    expect(toasts).toEqual([]);
    expect(save).not.toHaveBeenCalled();
  });

  it("sends only what the account is missing", async () => {
    finishInAccount("one");
    unlockInAccount("first-finish", 1000);
    finishInBrowser("one");
    finishInBrowser("two");
    unlockInBrowser("first-finish", 1000);
    unlockInBrowser("personal-collection", 2000);

    await sync();

    expect(save).toHaveBeenCalledOnce();
    expect(save.mock.calls[0][0]).toMatchObject({
      completions: [{ artworkId: "two", source: "catalog" }],
      unlocks: [{ achievementId: "personal-collection", unlockedAt: new Date(2000) }],
    });
  });

  it("awards and announces what two devices earned together", async () => {
    finishInAccount("one");
    unlockInAccount("first-finish", 1000);
    finishInBrowser("two");
    finishInBrowser("three");
    unlockInBrowser("first-finish", 1000);

    await sync();

    expect(toasts).toEqual(["catalog-hat-trick"]);
    expect(save.mock.calls[0][0].unlocks).toEqual([{ achievementId: "catalog-hat-trick", unlockedAt: new Date(9000) }]);
  });

  it("sends an earlier date than the account has", async () => {
    unlockInAccount("first-import", 4000);
    unlockInBrowser("first-import", 2000);

    await sync();

    expect(save.mock.calls[0][0].unlocks).toEqual([{ achievementId: "first-import", unlockedAt: new Date(2000) }]);
  });
});
