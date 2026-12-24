import { expect, test } from "bun:test";
import { coverNameSize } from "../src/lib/cover-name";

test("a short name is as big as a cover allows, a long one still fits", () => {
  expect(coverNameSize("Mini", 3)).toBe(15);
  expect(coverNameSize("Menagerie", 3)).toBeGreaterThan(12);
  expect(coverNameSize("Battle of the Knights", 3)).toBeGreaterThan(10);
  const long = "The Complicated War of the Four Dragon Kings of the North";
  expect(coverNameSize(long, 3)).toBeLessThan(coverNameSize("Menagerie", 3));
  expect(coverNameSize(long, 3)).toBeGreaterThanOrEqual(7);
  expect(coverNameSize("", 2)).toBe(15);
});
