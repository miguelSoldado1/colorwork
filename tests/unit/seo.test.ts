import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, it } from "vitest";

it("matches the social image size declared in the page metadata", () => {
  const image = readFileSync(resolve(import.meta.dirname, "../../public/social-preview.png"));

  expect(image.subarray(1, 4).toString("ascii")).toBe("PNG");
  expect(image.readUInt32BE(16)).toBe(1200);
  expect(image.readUInt32BE(20)).toBe(630);
});
