import type { AddHostedCreditsEffectImplementation } from "./definition-types";

/** Shared by offers and execution; pool means the pool after full activation costs. */
export function hostedCreditAdditionAmount(
  effect: AddHostedCreditsEffectImplementation,
  controllerCredits: number | undefined,
): number {
  if (!Number.isSafeInteger(effect.amount) || effect.amount <= 0)
    throw Error("hosted_credit_amount_invalid");
  if (effect.perControllerCredits === undefined) return effect.amount;
  if (
    !Number.isSafeInteger(effect.perControllerCredits) ||
    effect.perControllerCredits <= 0 ||
    !Number.isSafeInteger(controllerCredits) ||
    controllerCredits! < 0
  )
    throw Error("hosted_credit_pool_group_quote_missing");
  const amount =
    Math.floor(controllerCredits! / effect.perControllerCredits) *
    effect.amount;
  if (!Number.isSafeInteger(amount))
    throw Error("hosted_credit_amount_overflow");
  return amount;
}
