import { expect, it } from "vitest";
import { iceOverlapRatio, normalizeIceOverlap } from "./ice-overlap";

it("keeps space for short stacks and increases overlap from the third ICE", () => {
  expect(iceOverlapRatio("auto", 2, 5)).toBe(0);
  expect(iceOverlapRatio("auto", 3, 3)).toBeCloseTo(0.2);
  expect(iceOverlapRatio("auto", 5, 5)).toBeCloseTo(0.6);
  expect(iceOverlapRatio("auto", 3, 7)).toBe(0);
  expect(iceOverlapRatio("auto", 9, 9)).toBeCloseTo(0.6);
});

it("uses the chosen percentage even for two ICE", () => {
  for (const percent of [0, 35, 60])
    expect(iceOverlapRatio(normalizeIceOverlap(percent), 2, 5)).toBe(
      percent / 100,
    );
  expect(normalizeIceOverlap(undefined)).toBe("auto");
  expect(() => normalizeIceOverlap(61)).toThrow("INVALID_ICE_OVERLAP");
});
