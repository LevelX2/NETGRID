import type { ActivatedCardAbilityImplementation } from "./definition-ability-contracts";
import type { TakeHostedCreditsEffectImplementation } from "./definition-effect-contracts";

/** A bounded, public payout selected on the current activated action. */
export function selectedHostedCreditEffect(
  ability: ActivatedCardAbilityImplementation,
): TakeHostedCreditsEffectImplementation | undefined {
  const effects = ability.effects;
  if (
    !effects.some(
      (e) =>
        e.kind === "take_hosted_credits" && e.mode === "chosen_up_to_amount",
    )
  )
    return undefined;
  const [effect, tail] = effects;
  if (
    ability.kind !== "activated" ||
    effect?.kind !== "take_hosted_credits" ||
    effect.mode !== "chosen_up_to_amount" ||
    effect.source !== "source" ||
    effect.recipient !== "controller" ||
    effect.visibility !== "public" ||
    !Number.isSafeInteger(effect.amount) ||
    effect.amount! < 0 ||
    effects.length > 2 ||
    (tail !== undefined &&
      (tail.kind !== "trash_source_when_empty" ||
        tail.source !== "source" ||
        tail.visibility !== "public")) ||
    ability.costs.some((c) => c.kind !== "action" && c.kind !== "credit") ||
    ability.condition?.kind !== "source_has_hosted_credits"
  )
    throw Error("selected_hosted_credit_contract_invalid");
  return effect;
}

export function selectedHostedCreditMaximum(
  effect: TakeHostedCreditsEffectImplementation,
  available: number,
): number {
  if (
    effect.mode !== "chosen_up_to_amount" ||
    !Number.isSafeInteger(effect.amount) ||
    effect.amount! < 0 ||
    !Number.isSafeInteger(available) ||
    available < 0
  )
    throw Error("selected_hosted_credit_bound_invalid");
  return Math.min(effect.amount!, available);
}

export function selectedHostedCreditAmount(
  effect: TakeHostedCreditsEffectImplementation,
  available: number,
  selected: unknown,
): number {
  const maximum = selectedHostedCreditMaximum(effect, available);
  if (
    typeof selected !== "number" ||
    !Number.isSafeInteger(selected) ||
    selected < 0 ||
    selected > maximum
  )
    throw Error("selected_hosted_credit_amount_invalid");
  return selected;
}
