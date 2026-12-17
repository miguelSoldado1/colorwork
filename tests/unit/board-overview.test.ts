import { expect, it } from "vitest";
import { fitOverview } from "../../src/components/board/board-overview";

it.each([
  { expected: { height: 16, width: 160 }, height: 64, name: "wide", width: 640 },
  { expected: { height: 80, width: 8 }, height: 640, name: "tall", width: 64 },
])("fits a $name puzzle inside the overview without changing its aspect ratio", ({ expected, height, width }) => {
  expect(fitOverview(width, height, { height: 80, width: 160 })).toEqual(expected);
});
