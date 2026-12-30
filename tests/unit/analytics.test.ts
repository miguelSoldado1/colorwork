import { afterEach, describe, expect, it, vi } from "vitest";
import { clearRememberedUser, saveRememberedUser } from "@/lib/remembered-user";
import type { PuzzleDefinition } from "@/coloring/types";

const posthogMocks = vi.hoisted(() => ({ capture: vi.fn(), init: vi.fn() }));
vi.mock("posthog-js/dist/module.no-external", () => ({ default: posthogMocks }));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

const puzzle: PuzzleDefinition = {
  height: 4,
  id: "custom-secret-name-mabc",
  name: "A private filename",
  palette: ["#000000", "#ffffff"],
  targetPixels: new Uint8Array(16),
  width: 4,
};

describe("import events", () => {
  it("adds the board ID and measurements that follow an import to completion", async () => {
    vi.stubEnv("PROD", true);
    vi.stubEnv("VITE_POSTHOG_PROJECT_TOKEN", "test-token");
    vi.stubEnv("VITE_POSTHOG_HOST", "https://analytics.example.test");
    vi.resetModules();
    const analytics = await import("@/analytics/posthog");
    const speckled = { ...puzzle, targetPixels: new Uint8Array([0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1]) };

    analytics.trackCustomArtworkImported({
      pixelScale: 4,
      puzzle: speckled,
      sourceColorCount: 257,
      sourceHeight: 16,
      sourceWidth: 16,
      speckCleanup: true,
    });

    await vi.waitFor(() => expect(posthogMocks.capture).toHaveBeenCalledTimes(1));
    expect(posthogMocks.capture.mock.calls[0]).toEqual([
      "custom_artwork_imported",
      expect.objectContaining({
        artwork_id: "custom-secret-name-mabc",
        pixel_scale: 4,
        single_cell_share: 0.125,
        source_color_count: 257,
        speck_cleanup: true,
      }),
    ]);
  });
});

describe("sign-in state", () => {
  it("says whether the player is signed in without saying who they are", async () => {
    vi.stubEnv("PROD", true);
    vi.stubEnv("VITE_POSTHOG_PROJECT_TOKEN", "test-token");
    vi.stubEnv("VITE_POSTHOG_HOST", "https://analytics.example.test");
    const storage = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => storage.get(key) ?? null,
      removeItem: (key: string) => storage.delete(key),
      setItem: (key: string, value: string) => storage.set(key, value),
    });
    vi.resetModules();
    const analytics = await import("@/analytics/posthog");

    saveRememberedUser({ email: "player@example.test", id: "user-1", sessionExpiresAt: Date.now() + 60_000 });
    analytics.trackAchievementUnlocked("first-import");
    clearRememberedUser();
    analytics.trackSignInOpened();

    await vi.waitFor(() => expect(posthogMocks.capture).toHaveBeenCalledTimes(2));
    expect(posthogMocks.capture.mock.calls).toEqual([
      ["achievement_unlocked", { achievement_id: "first-import", signed_in: true }],
      ["sign_in_opened", { signed_in: false }],
    ]);
  });
});

describe("development", () => {
  it("sends nothing even when PostHog is configured", async () => {
    vi.stubEnv("PROD", false);
    vi.stubEnv("VITE_POSTHOG_PROJECT_TOKEN", "test-token");
    vi.stubEnv("VITE_POSTHOG_HOST", "https://analytics.example.test");
    vi.resetModules();
    const analytics = await import("@/analytics/posthog");
    analytics.trackAchievementUnlocked("first-import");
    await vi.dynamicImportSettled();
    expect(posthogMocks.capture).not.toHaveBeenCalled();
  });
});

describe("progress milestone events", () => {
  it("captures each quarter milestone once as painting crosses it", async () => {
    vi.stubEnv("PROD", true);
    vi.stubEnv("VITE_POSTHOG_PROJECT_TOKEN", "test-token");
    vi.stubEnv("VITE_POSTHOG_HOST", "https://analytics.example.test");
    vi.resetModules();
    const analytics = await import("@/analytics/posthog");
    const milestoneUpdate = { puzzle, source: "catalog", totalCells: 16 } as const;

    analytics.trackProgressMilestones({ ...milestoneUpdate, paintedCells: 3, previousPaintedCells: 0 });
    analytics.trackProgressMilestones({ ...milestoneUpdate, paintedCells: 4, previousPaintedCells: 3 });
    analytics.trackProgressMilestones({ ...milestoneUpdate, paintedCells: 5, previousPaintedCells: 4 });
    analytics.trackProgressMilestones({ ...milestoneUpdate, paintedCells: 16, previousPaintedCells: 5 });
    await vi.waitFor(() => expect(posthogMocks.capture).toHaveBeenCalledTimes(3));

    const { calls } = posthogMocks.capture.mock;
    expect(calls.map(([event, properties]) => [event, properties.artwork_id, properties.milestone_percent])).toEqual([
      ["puzzle_milestone_reached", puzzle.id, 25],
      ["puzzle_milestone_reached", puzzle.id, 50],
      ["puzzle_milestone_reached", puzzle.id, 75],
    ]);
  });
});
