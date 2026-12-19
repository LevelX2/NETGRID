import type { LegalAction } from "@netgrid/shared";

/** The optional trigger commits damage. Only the end-of-turn window deals it. */
export function runnerDelayedActionDamage(action: LegalAction) {
  const p = action.payload;
  if (p?.runnerUtilityAbility !== "optional_extra_action_with_delayed_damage")
    return undefined;
  if (
    action.side !== "runner" ||
    action.type !== "trigger_ability" ||
    !action.source ||
    p.cardId !== action.source ||
    typeof p.gainedActions !== "number" ||
    !Number.isSafeInteger(p.gainedActions) ||
    p.gainedActions <= 0 ||
    typeof p.delayedDamageAmount !== "number" ||
    !Number.isSafeInteger(p.delayedDamageAmount) ||
    p.delayedDamageAmount <= 0 ||
    p.delayedDamageType !== "core" ||
    p.damageTiming !== "end_of_turn" ||
    p.damagePreventable !== false ||
    p.damageAmount !== undefined ||
    p.damageRecipient !== undefined
  )
    throw new Error("runner_delayed_action_damage_quote_invalid");
  return {
    runnerUtilityAbility: p.runnerUtilityAbility,
    gainedActions: p.gainedActions,
    delayedDamageAmount: p.delayedDamageAmount,
    delayedDamageType: p.delayedDamageType,
    damageTiming: p.damageTiming,
    damagePreventable: p.damagePreventable,
  } as const;
}
