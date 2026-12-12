import { expect, test } from "vitest";
import { cardRowCount, largestFittingPercent } from "./card-row-fit";

test.each([
  [720, 120, 1],
  [600, 100, 1],
  [420, 70, 1],
  [419, 120, 2],
  [280, 90, 2],
  [209, 100, 3],
  [69, 70, Infinity],
])("fits six cards into %i px", (available, size, rows) => {
  const measure = (percent: number) => cardRowCount(available, percent, 0, 6);
  expect(largestFittingPercent(70, 120, measure)).toBe(size);
  expect(measure(size)).toBe(rows);
});

test("respects gaps and fixed settings", () => {
  expect(
    largestFittingPercent(70, 120, (p) => cardRowCount(300, p, 10, 3)),
  ).toBe(90);
  expect(
    largestFittingPercent(100, 100, () => {
      throw Error("unnecessary measurement");
    }),
  ).toBe(100);
});
