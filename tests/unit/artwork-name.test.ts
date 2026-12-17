import { expect, it } from "vitest";
import { constrainArtworkName, isArtworkNameWithinLimit, MAX_ARTWORK_NAME_LENGTH } from "@/levels/artwork-name";

it("shortens an overlong name to one the rename limit accepts", () => {
  const overlong = "x".repeat(MAX_ARTWORK_NAME_LENGTH + 20);

  expect(constrainArtworkName(overlong)).toBe("x".repeat(MAX_ARTWORK_NAME_LENGTH));
  expect(isArtworkNameWithinLimit(overlong)).toBe(false);
  expect(isArtworkNameWithinLimit(constrainArtworkName(overlong))).toBe(true);
});
