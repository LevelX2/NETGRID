import type { LegalAction } from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import { applyPublicCardAbilityContext } from "./public-card-ability-context";

function action(payload: NonNullable<LegalAction["payload"]>): LegalAction {
  return {
    actionId: "ability-result",
    side: "runner",
    type: "activated_card_ability",
    label: "internal diagnostic label",
    source: "source",
    timingPoint: "runner_action.main",
    costs: [],
    targetRequirements: [],
    visibility: "private_to_actor",
    expiresAtStateVersion: 1,
    payload: { cardImplementationAbility: "activated", ...payload },
  };
}

describe("public activated ability results", () => {
  it("does not publish an ordinary ability's private target definition", () => {
    const context: Record<string, unknown> = {};
    applyPublicCardAbilityContext(
      action({ targetCardDefinitionId: 635 }),
      context,
    );
    expect(context).not.toHaveProperty("targetCardDefinitionId");
  });

  it.each([
    { iceStrengthBonusApplied: -3 },
    {
      iceStrengthBonusApplied: -3,
      iceStrengthBonusExpires: "encounter_end",
      targetCardDefinitionId: -1,
    },
    {
      iceStrengthBonusApplied: -3,
      iceStrengthBonusExpires: "turn_end",
      targetCardDefinitionId: 635,
    },
  ])("rejects an incomplete or invalid encounter result: %j", (payload) => {
    expect(() => applyPublicCardAbilityContext(action(payload), {})).toThrow(
      "public_encounter_strength_result_invalid",
    );
  });
});
