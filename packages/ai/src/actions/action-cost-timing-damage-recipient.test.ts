import type { LegalAction } from "@netgrid/shared";
import { expect, it } from "vitest";
import { costProfileForAction } from "./action-cost-timing";

function action(
  side: "corp" | "runner",
  recipient?: "corp" | "runner",
): LegalAction {
  return {
    actionId: "bound.damage.activation",
    side,
    type: "activated_card_ability",
    label: "Damage activation",
    source: "scored_source",
    timingPoint: side === "corp" ? "corp_action.main" : "runner_action.main",
    costs: [{ clicks: 1 }],
    targetRequirements: [],
    visibility: "public",
    expiresAtStateVersion: 5,
    payload: {
      damageType: "meat",
      damageAmount: 1,
      ...(recipient ? { damageRecipient: recipient } : {}),
    },
  };
}

it("keeps explicit damage to the opposing side out of the acting side's costs", () => {
  for (const [side, recipient] of [["corp", "runner"], ["runner", "corp"]] as const) {
    const profile = costProfileForAction(action(side, recipient));
    expect(profile).toMatchObject({
      costKnownStatus: "known",
      clickCost: 1,
      creditCost: 0,
      additionalCosts: [],
    });
    expect(profile.selfDamage).toBeUndefined();
  }
});

it("binds end-of-turn core damage to the optional extra action alone", () => {
  const trigger: LegalAction = {
    ...action("runner"),
    type: "trigger_ability",
    costs: [],
    payload: {
      cardId: "scored_source",
      runnerUtilityAbility: "optional_extra_action_with_delayed_damage",
      gainedActions: 1,
      delayedDamageAmount: 1,
      delayedDamageType: "core",
      damageTiming: "end_of_turn",
      damagePreventable: false,
    },
  };
  expect(costProfileForAction(trigger).selfDamage).toMatchObject([
    { type: "core", amount: 1 },
  ]);
  expect(
    costProfileForAction({ ...trigger, type: "install_card", payload: {} })
      .selfDamage,
  ).toBeUndefined();
  expect(() =>
    costProfileForAction({
      ...trigger,
      payload: { ...trigger.payload, delayedDamageAmount: 0 },
    }),
  ).toThrow("runner_delayed_action_damage_quote_invalid");
});

it.each(["own_corp", "own_runner", "recipient_missing"] as const)(
  "preserves unresolved or self damage cost facts: %s",
  (variant) => {
    const ownRunner = variant === "own_runner";
    const result = costProfileForAction(
      action(
        ownRunner ? "runner" : "corp",
        variant === "recipient_missing"
          ? undefined
          : ownRunner
            ? "runner"
            : "corp",
      ),
    );
    expect(result.additionalCosts).toEqual(
      expect.arrayContaining(["damageType", "damageAmount"]),
    );
    if (ownRunner)
      expect(result.selfDamage).toMatchObject([{ type: "meat", amount: 1 }]);
  },
);
