import { describe, expect, it } from "vitest";
import { aiVariationKey, keyedRandomFraction } from "./index";

describe("aiVariationKey", () => {
  it("is stable per seed, differs between seeds and never contains the seed", () => {
    const seeds = ["a", "b", "match-seed_0011", "f".repeat(64)];
    const keys = seeds.map(aiVariationKey);
    expect(new Set(keys).size).toBe(seeds.length);
    for (const [index, seed] of seeds.entries()) {
      expect(keys[index]).toMatch(/^[0-9a-f]{64}$/);
      expect(aiVariationKey(seed)).toBe(keys[index]);
      expect(keys[index]).not.toBe(seed);
    }
  });

  it("does not stand in for the Engine seed", () => {
    const seed = "0123456789abcdef".repeat(4);
    expect(keyedRandomFraction(aiVariationKey(seed), "draw")).not.toBe(
      keyedRandomFraction(seed, "draw"),
    );
  });

  it("fails visibly without a seed", () => {
    expect(() => aiVariationKey("")).toThrow("ai_variation_seed_missing");
  });
});
