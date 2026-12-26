import { describe, it, expect } from "vitest";
import { firstBloodCatalog } from "./first-blood";

describe("First Blood catalogue", () => {
  it("ships anonymous, versioned editor facts for both sides", () => {
    const sides = new Set<string>();
    for (const [key, profile] of Object.entries(firstBloodCatalog.profiles)) {
      expect(key).toMatch(/^[a-f0-9]{64}$/);
      expect(profile.revision).toBe(firstBloodCatalog.revision);
      expect(profile.rules.pool).toBeNull();
      expect(profile.rules.traceRules).toBeNull();
      expect(Object.keys(profile).sort()).toEqual([
        "agendaPoints",
        "cards",
        "directPublicity",
        "revision",
        "rules",
        "side",
        "totalCards",
      ]);
      expect(profile.cards.reduce((sum, c) => sum + c.quantity, 0)).toBe(
        profile.totalCards,
      );
      sides.add(profile.side);
    }
    expect(sides).toEqual(new Set(["runner", "corp"]));
  });
});
