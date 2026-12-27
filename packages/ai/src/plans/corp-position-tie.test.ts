import { describe, expect, it } from "vitest";
import {
  centralCover,
  preferEqualTurn,
  compareTurnEnds,
} from "./corp-position-tie";
import type { CorpPositionOutlook } from "./corp-position-search";
import type { CorpStrategicOffer } from "./corp-strategic-offers";

describe("Equal Corp positions", () => {
  const row = (rez: number, terminal = false, central = "hq") => ({
    cover: centralCover({
      provider: "defense",
      investment: "install_card",
      site: central,
      protection: {
        funded: true,
        protectsScore: true,
        rez,
        access: { numerator: 0, denominator: 1 },
      },
      immediate: { credits: 1 },
    } as unknown as CorpStrategicOffer),
    outlook: {
      stop: "turn_complete",
      after: {
        points: 1,
        runnerPoints: 5,
        nextTurn: 0,
        free: 2,
        overload: 0,
        attack: { terminal, maximum: 2, exposure: 1 },
      },
    } as unknown as CorpPositionOutlook,
  });
  it("prefers equivalent central protection with less total cost, preserving unknowns and higher primary values", () => {
    const cheap = row(4),
      costly = row(6);
    expect(cheap.cover?.cost).toBe(5);
    expect(preferEqualTurn([costly, cheap], [3, 3], 0)).toBe(1);
    const ties: NonNullable<Parameters<typeof preferEqualTurn>[3]> = [];
    expect(preferEqualTurn([costly, cheap], [3, 3], 0, ties)).toBe(1);
    expect(ties).toMatchObject([
      { incumbent: 0, challenger: 1, criterion: "cover_cost", delta: 2 },
    ]);
    expect(preferEqualTurn([cheap, row(6, true)], [3, 3], 1, ties)).toBe(0);
    expect(ties[1]).toMatchObject({
      incumbent: 1,
      challenger: 0,
      criterion: "terminal_risk",
      delta: 1,
    });
    expect(preferEqualTurn([costly, cheap], [4, 3], 0)).toBe(0);
    expect(preferEqualTurn([costly, row(3, false, "rd")], [3, 3], 0)).toBe(0);
    expect(preferEqualTurn([cheap, row(6, true)], [3, 3], 1)).toBe(0);
    expect(compareTurnEnds(costly, row(1, true))).toBeGreaterThan(0);
    expect(
      preferEqualTurn(
        [
          costly,
          {
            ...cheap,
            outlook: { ...cheap.outlook, stop: "information_boundary" },
          },
        ],
        [0, 0],
        0,
      ),
    ).toBe(0);
  });
});
