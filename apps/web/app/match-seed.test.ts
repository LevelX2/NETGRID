import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createMatchSeed,
  LEGACY_DEFAULT_MATCH_SEED,
  normalizeMatchSeed,
} from "./match-seed";

describe("match seed helpers", () => {
  afterEach(() => vi.restoreAllMocks());
  it("creates a readable fresh match seed", () => {
    const now = 1_700_000_000_000;
    const seed = createMatchSeed({ now, randomPart: "abc123" });
    expect(seed).toMatch(/^match-[a-z0-9]+-abc123$/);
    expect(seed).toBe(createMatchSeed({ now, randomPart: "abc123" }));
    expect(seed).not.toBe(createMatchSeed({ now: now + 1, randomPart: "abc123" }));
    expect(seed).not.toBe(createMatchSeed({ now, randomPart: "abc124" }));
  });

  it("keeps explicit custom seeds", () => {
    expect(normalizeMatchSeed("  custom-seed  ")).toBe("custom-seed");
  });

  it("replaces blank and legacy demo seeds with fresh seeds", () => {
    vi.spyOn(globalThis.Date, "now").mockReturnValue(1_700_000_000_000);
    vi.spyOn(globalThis.Math, "random").mockReturnValue(0.123456789);

    for (const input of ["", LEGACY_DEFAULT_MATCH_SEED, undefined]) {
      const fresh = normalizeMatchSeed(input);
      expect(fresh).toMatch(/^match-[a-z0-9]+-[a-z0-9]+$/);
      expect(fresh).not.toBe(LEGACY_DEFAULT_MATCH_SEED);
    }
  });
});
