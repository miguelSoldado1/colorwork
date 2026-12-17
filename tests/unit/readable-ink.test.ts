import { expect, it } from "vitest";
import { DARK_INK, LIGHT_INK, readableInk } from "../../src/coloring/readable-ink";

it.each([
  { expected: LIGHT_INK, name: "near-black", swatch: "#000000" },
  { expected: DARK_INK, name: "near-white", swatch: "#ffffff" },
  { expected: LIGHT_INK, name: "dark gray", swatch: "#606060" },
  { expected: DARK_INK, name: "muted green", swatch: "#4f8d76" },
])("picks the higher-contrast ink for $name", ({ expected, swatch }) => {
  expect(readableInk(swatch)).toBe(expected);
});
