import { describe, expect, it } from "vitest";
import { mergeProgress } from "@/coloring/merge-progress";
import type { SyncedProgress } from "@/coloring/merge-progress";

const EARLIER = new Date("2026-12-01T10:00:00Z");
const LATER = new Date("2026-12-02T10:00:00Z");

function progress(values: Partial<SyncedProgress>): SyncedProgress {
  return {
    attempt: 1,
    paintedCells: new Uint8Array(2),
    puzzleSignature: "4x4:2:abc",
    updatedAt: EARLIER,
    ...values,
  };
}

describe("mergeProgress", () => {
  it("keeps every cell painted on either device", () => {
    const phone = progress({ paintedCells: new Uint8Array([0b0000_0011, 0b1000_0000]) });
    const laptop = progress({ paintedCells: new Uint8Array([0b0000_0110, 0b0000_0001]), updatedAt: LATER });
    const expected = progress({ paintedCells: new Uint8Array([0b0000_0111, 0b1000_0001]), updatedAt: LATER });

    expect(mergeProgress(phone, laptop)).toEqual(expected);
    expect(mergeProgress(laptop, phone)).toEqual(expected);
  });

  it("keeps a restart when the other device still has the old painting", () => {
    const restarted = progress({ attempt: 2 });
    const oldPainting = progress({ paintedCells: new Uint8Array([0xff, 0xff]), updatedAt: LATER });

    expect(mergeProgress(restarted, oldPainting)).toEqual(restarted);
    expect(mergeProgress(oldPainting, restarted)).toEqual(restarted);
  });
});
