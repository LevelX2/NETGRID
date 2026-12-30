import { describe, expect, it } from "vitest";
import { centralDefenseAgendaLossUpperBound } from "./corp-central-defense-allocation";
import { scoredInstallKnownRouteDominatesBound } from "./scored-ice-install";

const inventory = (populationCardCount: number, agendaPointValue: number) => ({
  populationCardCount,
  agendaCardCount: 1,
  agendaPointValue,
  importantTrashableCardCount: 0,
});

describe("scored install: unknown agenda loss is a ceiling, not a quoted need", () => {
  it("proves strict dominance without assigning the unknown loss a value", () => {
    const upper = centralDefenseAgendaLossUpperBound(inventory(5, 2), 1)!;
    expect(upper).toEqual({ numerator: 2, denominator: 5 });
    expect(
      scoredInstallKnownRouteDominatesBound(
        { numerator: 1, denominator: 2 },
        upper,
        true,
        true,
      ),
    ).toBe(true);
  });
  it("keeps equality, a larger ceiling and higher-priority progress unresolved", () => {
    const half = { numerator: 1, denominator: 2 };
    expect(scoredInstallKnownRouteDominatesBound(half, half, true, true)).toBe(
      false,
    );
    expect(
      scoredInstallKnownRouteDominatesBound(
        half,
        centralDefenseAgendaLossUpperBound(inventory(3, 2), 1)!,
        true,
        true,
      ),
    ).toBe(false);
    expect(
      scoredInstallKnownRouteDominatesBound(
        half,
        { numerator: 2, denominator: 5 },
        false,
        true,
      ),
    ).toBe(false);
    expect(
      scoredInstallKnownRouteDominatesBound(
        { numerator: 0, denominator: 1 },
        { numerator: 0, denominator: 1 },
        true,
        true,
      ),
    ).toBe(false);
  });
  it("does not supply a ceiling from malformed inventory or access count", () => {
    expect(
      centralDefenseAgendaLossUpperBound(inventory(0, 2), 1),
    ).toBeUndefined();
    expect(
      centralDefenseAgendaLossUpperBound(inventory(5, 2), 0),
    ).toBeUndefined();
    expect(
      centralDefenseAgendaLossUpperBound(inventory(5, 2), 1.5),
    ).toBeUndefined();
  });
});
