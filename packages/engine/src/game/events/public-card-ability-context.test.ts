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

describe("public rez subtype choices", () => {
  it("keeps a completed choice separate from the next opened choice", () => {
    const context: Record<string, unknown> = {};
    applyPublicCardAbilityContext(
      action({
        sourceDefinitionId: 649,
        rezSubtypeChosen: true,
        selectedSubtype: "wall",
        selectedSubtypeCardInstanceId: "first-station",
        selectedSubtypeCardDefinitionId: 672,
        rezSubtypeChoiceOpened: true,
        rezSubtypeChoiceCardInstanceId: "next-station",
        rezSubtypeChoiceCardDefinitionId: 672,
      }),
      context,
    );
    expect(context).toMatchObject({
      sourceDefinitionId: 649,
      rezSubtypeChosen: true,
      selectedSubtype: "wall",
      selectedSubtypeCardInstanceId: "first-station",
      selectedSubtypeCardDefinitionId: 672,
      rezSubtypeChoiceOpened: true,
      rezSubtypeChoiceCardInstanceId: "next-station",
      rezSubtypeChoiceCardDefinitionId: 672,
    });
  });

  it.each([
    {
      rezSubtypeChosen: true,
      selectedSubtype: "wall",
      selectedSubtypeCardInstanceId: "station",
    },
    { rezSubtypeChoiceOpened: true, rezSubtypeChoiceCardInstanceId: "station" },
  ])("rejects an incomplete public source binding", (payload) => {
    expect(() => applyPublicCardAbilityContext(action(payload), {})).toThrow(
      /public_rez_subtype_(result|choice)_binding_missing/u,
    );
  });
});

describe("public activated ability results", () => {
  it.each([
    ["encounter_end", -3],
    ["encounter_end", 3],
    ["turn_end", 5],
    ["turn_end", 0],
  ] as const)(
    "publishes the actual %s strength result %s",
    (expires, amount) => {
      const payload = {
        iceStrengthBonusApplied: amount,
        iceStrengthBonusExpires: expires,
        targetCardDefinitionId: 635,
      };
      const context: Record<string, unknown> = {};
      applyPublicCardAbilityContext(action(payload), context);
      expect(context).toMatchObject(payload);
    },
  );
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
    {
      iceStrengthBonusApplied: 0,
      iceStrengthBonusExpires: "encounter_end",
      targetCardDefinitionId: 635,
    },
    {
      iceStrengthBonusApplied: 3,
      iceStrengthBonusExpires: "unknown",
      targetCardDefinitionId: 635,
    },
  ])("rejects an incomplete or invalid encounter result: %j", (payload) => {
    expect(() => applyPublicCardAbilityContext(action(payload), {})).toThrow(
      "public_ice_strength_result_invalid",
    );
  });
});
