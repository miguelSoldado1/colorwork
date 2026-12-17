import { describe, expect, it } from "vitest";
import { ACHIEVEMENTS, type AchievementDefinition } from "@/achievements/achievement-catalog";
import { type AchievementMetricValues, getAchievementProgress } from "@/achievements/evaluate-achievements";

const ACHIEVEMENT_ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const NO_PROGRESS: AchievementMetricValues = {
  "completed-catalog-puzzles": 0,
  "completed-imported-puzzles": 0,
  "completed-puzzles": 0,
  "stored-imported-puzzles": 0,
};

const fiveFinishes: AchievementDefinition = {
  criteria: { metric: "completed-puzzles", threshold: 5 },
  description: "Finish five artworks",
  id: "five-finishes",
  name: "Five finishes",
};

describe("achievement catalog", () => {
  it("defines stable, unique achievement ids", () => {
    const ids = ACHIEVEMENTS.map((definition) => definition.id);

    expect(ACHIEVEMENTS.length).toBeGreaterThan(0);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) {
      expect(id).toMatch(ACHIEVEMENT_ID_PATTERN);
    }
  });
});

describe("getAchievementProgress", () => {
  it("reports progress toward a locked achievement", () => {
    const values = { ...NO_PROGRESS, "completed-puzzles": 3 };

    expect(getAchievementProgress(fiveFinishes, values)).toEqual({ current: 3, target: 5 });
  });

  it("caps displayed progress at the achievement target", () => {
    const values = { ...NO_PROGRESS, "completed-puzzles": 12 };

    expect(getAchievementProgress(fiveFinishes, values)).toEqual({ current: 5, target: 5 });
  });
});
