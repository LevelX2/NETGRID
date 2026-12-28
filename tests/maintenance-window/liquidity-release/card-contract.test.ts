import { describe, expect, it } from "vitest";
import { finalizeCardSpec } from "../../../packages/cards/src/card-spec-validation";
import { cardSpec } from "../../../packages/cards/src/specs/maintenance-window/mw_c02_liquidity-release.card-spec";

describe("We Call It Efficiency's approved overload income", () => {
  it("keeps 4/2 and the 3-credit score, with a separate automatic public capability", () => {
    const spec = finalizeCardSpec(cardSpec);
    expect(spec.engine.characteristics.numeric).toMatchObject({
      advancementRequirement: 4,
      agendaPoints: 2,
    });
    expect(spec.engine.scoredAgenda).toMatchObject({
      kind: "gain_credits_on_score",
      amount: 3,
    });
    expect(spec.engine.maintenanceEntryCreditReward).toMatchObject({
      availability: "corp_scored",
      trigger: "first_own_maintenance_entry_each_turn",
      amount: 2,
      visibility: "public",
    });
    expect(spec.printings).toContainEqual(
      expect.objectContaining({ printingId: "maintenance_window_mw-c02" }),
    );
  });
  it.each([0, -1, 1.5, Number.NaN])(
    "rejects invalid reward amount %s",
    (amount) => {
      const invalid = structuredClone(cardSpec);
      invalid.engine.maintenanceEntryCreditReward.amount = amount;
      expect(() => finalizeCardSpec(invalid)).toThrow(
        "maintenanceEntryCreditReward",
      );
    },
  );
});
